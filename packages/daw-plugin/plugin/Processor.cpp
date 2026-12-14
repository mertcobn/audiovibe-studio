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

void SendProcessor::prepareToPlay(double sampleRate, int samplesPerBlock) {
  slot_->prepare(sampleRate, samplesPerBlock);
  zeros_.assign((size_t)std::max(samplesPerBlock, 1), 0.0f);
}

int64_t SendProcessor::position() {
  int64_t pos = -1;
  bool playing = false;
  if (auto* head = getPlayHead())
    if (auto p = head->getPosition()) {
      if (auto t = p->getTimeInSamples()) pos = *t;
      playing = p->getIsPlaying();
    }
  slot_->playing.store(playing, std::memory_order_relaxed);
  return pos;
}

void SendProcessor::processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer&) {
  // The audio is not changed. Only channel 0 (left) is sent (Mert: stereo tracks send the left side).
  if (isNonRealtime() || getTotalNumInputChannels() == 0 || slot_->channel.load(std::memory_order_relaxed) < 0) return;
  slot_->write(buffer.getReadPointer(0), buffer.getNumSamples(), position());
}

void SendProcessor::processBlockBypassed(juce::AudioBuffer<float>& buffer, juce::MidiBuffer&) {
  // A track that stops writing holds every channel until it counts as gone (~60 ms): send silence instead.
  if (isNonRealtime() || zeros_.empty() || slot_->channel.load(std::memory_order_relaxed) < 0) return;
  const int64_t pos = position();
  const int n = buffer.getNumSamples(), step = (int)zeros_.size();
  for (int i = 0; i < n; i += step) slot_->write(zeros_.data(), std::min(step, n - i), pos < 0 ? -1 : pos + i);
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
