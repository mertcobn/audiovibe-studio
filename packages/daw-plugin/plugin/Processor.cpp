#include "Processor.h"

#include "Editor.h"

#include <algorithm>
#include <cstring>

#include "pluginterfaces/vst/ivstchannelcontextinfo.h"

// The host's channel context (VST3 IInfoListener). Lives as long as the processor; the host only borrows it.
// IIDs are compared as bytes (INLINE_UID): the SDK's iid objects are defined only in the VST3 wrapper.
class TrackListener final : public Steinberg::Vst::ChannelContext::IInfoListener {
 public:
  explicit TrackListener(SendProcessor& p) : proc_(p) {}

  static bool is(const Steinberg::TUID a, const Steinberg::TUID b) { return std::memcmp(a, b, sizeof(Steinberg::TUID)) == 0; }
  static const Steinberg::TUID& listenerId() {
    static const Steinberg::TUID id = INLINE_UID(0x0F194781, 0x8D984ADA, 0xBBA0C1EF, 0xC011D8D0);
    return id;
  }

  Steinberg::tresult PLUGIN_API queryInterface(const Steinberg::TUID iid, void** obj) override {
    static const Steinberg::TUID unknown = INLINE_UID(0x00000000, 0x00000000, 0xC0000000, 0x00000046);
    if (is(iid, listenerId()) || is(iid, unknown)) {
      *obj = this;
      return Steinberg::kResultOk;
    }
    *obj = nullptr;
    return Steinberg::kNoInterface;
  }
  Steinberg::uint32 PLUGIN_API addRef() override { return 1; }
  Steinberg::uint32 PLUGIN_API release() override { return 1; }

  Steinberg::tresult PLUGIN_API setChannelContextInfos(Steinberg::Vst::IAttributeList* list) override {
    if (list == nullptr) return Steinberg::kResultOk;
    namespace cc = Steinberg::Vst::ChannelContext;
    juce::String name;
    Steinberg::Vst::String128 n{};
    if (list->getString(cc::kChannelNameKey, n, sizeof(n)) == Steinberg::kResultTrue)
      name = juce::String(juce::CharPointer_UTF16(reinterpret_cast<const juce::CharPointer_UTF16::CharType*>(n)));
    std::optional<uint32_t> argb;
    Steinberg::int64 colour = 0;
    if (list->getInt(cc::kChannelColorKey, colour) == Steinberg::kResultTrue) argb = (uint32_t)colour;
    Steinberg::int64 index = 0;  // 1-based
    if (list->getInt(cc::kChannelIndexKey, index) != Steinberg::kResultTrue) index = 0;
    proc_.setTrack(name, argb, (int)index);
    return Steinberg::kResultOk;
  }

 private:
  SendProcessor& proc_;
};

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

void SendProcessor::setChannel(int wire) {
  slot_->autoChannel = false;
  slot_->channel = (wire >= 0 && wire <= kMaxChannel) ? wire : -1;
}

void SendProcessor::setAuto() { slot_->autoChannel = true; }

void SendProcessor::setTrack(const juce::String& name, std::optional<uint32_t> argb, int number) {
  slot_->setName(name.toStdString(), argb ? (*argb & 0xffffff) : 0u);
  slot_->hostIndex = number >= 1 && number <= kMaxChannel + 1 ? number - 1 : -1;
}

int32_t SendProcessor::queryIEditController(const Steinberg::TUID iid, void** obj) {
  if (TrackListener::is(iid, TrackListener::listenerId())) {
    if (!trackListener_) trackListener_ = std::make_unique<TrackListener>(*this);
    *obj = trackListener_.get();
    return Steinberg::kResultOk;
  }
  *obj = nullptr;
  return Steinberg::kNoInterface;
}

void SendProcessor::getStateInformation(juce::MemoryBlock& dest) {
  juce::XmlElement xml("send");
  xml.setAttribute("channel", channel() + 1);  // 1..144, 0: off
  xml.setAttribute("auto", isAuto() ? 1 : 0);
  copyXmlToBinary(xml, dest);
}

void SendProcessor::setStateInformation(const void* data, int size) {
  // A project saved before 0.1.2 has no "auto": its channel was picked by hand.
  if (auto xml = getXmlFromBinary(data, size))
    if (xml->hasTagName("send")) {
      slot_->channel = std::clamp(xml->getIntAttribute("channel", 0) - 1, -1, kMaxChannel);
      slot_->autoChannel = xml->getIntAttribute("auto", 0) != 0;
    }
}

void SendProcessor::updateTrackProperties(const TrackProperties& p) {
  slot_->setName(p.name.value_or(juce::String()).toStdString(),
                 p.colourARGB ? (uint32_t)(*p.colourARGB & 0xffffff) : 0u);
}

juce::AudioProcessorEditor* SendProcessor::createEditor() { return new SendEditor(*this); }

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new SendProcessor(); }
