#include "Processor.h"

#include "Editor.h"

SendProcessor::SendProcessor()
    : AudioProcessor(BusesProperties()
                         .withInput("Input", juce::AudioChannelSet::stereo(), true)
                         .withOutput("Output", juce::AudioChannelSet::stereo(), true)),
      hub_(Hub::acquire()),
      slot_(hub_->attach()) {}

SendProcessor::~SendProcessor() { hub_->detach(slot_); }

bool SendProcessor::isBusesLayoutSupported(const BusesLayout& l) const {
  const auto in = l.getMainInputChannelSet(), out = l.getMainOutputChannelSet();
  return in == out && (in == juce::AudioChannelSet::mono() || in == juce::AudioChannelSet::stereo());
}

void SendProcessor::prepareToPlay(double sampleRate, int samplesPerBlock) { slot_->prepare(sampleRate, samplesPerBlock); }

void SendProcessor::processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer&) {
  // The audio is not changed. Only channel 0 (left) is sent (Mert: stereo tracks send the left side).
  if (isNonRealtime() || getTotalNumInputChannels() == 0 || slot_->channel.load(std::memory_order_relaxed) < 0) return;
  int64_t pos = -1;
  bool playing = false;
  if (auto* head = getPlayHead())
    if (auto p = head->getPosition()) {
      if (auto t = p->getTimeInSamples()) pos = *t;
      playing = p->getIsPlaying();
    }
  slot_->playing.store(playing, std::memory_order_relaxed);
  slot_->write(buffer.getReadPointer(0), buffer.getNumSamples(), pos);
}

void SendProcessor::setChannel(int wire) { slot_->channel = (wire >= 0 && wire <= kMaxChannel) ? wire : -1; }

void SendProcessor::getStateInformation(juce::MemoryBlock& dest) {
  juce::XmlElement xml("send");
  xml.setAttribute("channel", channel() + 1);  // 1..144, 0: off
  copyXmlToBinary(xml, dest);
}

void SendProcessor::setStateInformation(const void* data, int size) {
  if (auto xml = getXmlFromBinary(data, size))
    if (xml->hasTagName("send")) setChannel(xml->getIntAttribute("channel", 0) - 1);
}

void SendProcessor::updateTrackProperties(const TrackProperties& p) {
  slot_->setName(p.name.value_or(juce::String()).toStdString(),
                 p.colourARGB ? (uint32_t)(*p.colourARGB & 0xffffff) : 0u);
}

juce::AudioProcessorEditor* SendProcessor::createEditor() { return new SendEditor(*this); }

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new SendProcessor(); }
