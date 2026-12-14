// audiovibe Send: passes audio through untouched and hands the first (left) input channel to the
// process's hub, which sends it to the site (spec §5).
#pragma once
#include <juce_audio_processors/juce_audio_processors.h>

#include <memory>
#include <vector>

#include "Hub.h"

class SendProcessor : public juce::AudioProcessor {
 public:
  SendProcessor();
  ~SendProcessor() override;

  bool isBusesLayoutSupported(const BusesLayout& layouts) const override;
  void prepareToPlay(double sampleRate, int samplesPerBlock) override;
  void releaseResources() override {}
  void processBlock(juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
  /** Bypassed: the audio passes untouched and silence is sent, so the hub never waits for this track. */
  void processBlockBypassed(juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
  using AudioProcessor::processBlock;
  using AudioProcessor::processBlockBypassed;

  juce::AudioProcessorEditor* createEditor() override;
  bool hasEditor() const override { return true; }

  const juce::String getName() const override { return "audiovibe Send"; }
  bool acceptsMidi() const override { return false; }
  bool producesMidi() const override { return false; }
  double getTailLengthSeconds() const override { return 0; }

  int getNumPrograms() override { return 1; }
  int getCurrentProgram() override { return 0; }
  void setCurrentProgram(int) override {}
  const juce::String getProgramName(int) override { return {}; }
  void changeProgramName(int, const juce::String&) override {}

  void getStateInformation(juce::MemoryBlock&) override;
  void setStateInformation(const void*, int) override;
  void updateTrackProperties(const TrackProperties&) override;

  /** Wire channel 0..143, -1: off. */
  int channel() const { return slot_->channel.load(); }
  void setChannel(int wire);
  const Slot& slot() const { return *slot_; }
  bool connected() const { return hub_->connected(); }

 private:
  std::shared_ptr<Hub> hub_;
  Slot* slot_;
  /** Audio thread: the DAW position and transport, onto the slot; the block's position. */
  int64_t position();
  std::vector<float> zeros_;
};
