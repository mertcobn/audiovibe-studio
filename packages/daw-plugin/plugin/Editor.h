#pragma once
#include <juce_audio_processors/juce_audio_processors.h>

class SendProcessor;

class SendEditor : public juce::AudioProcessorEditor, private juce::Timer {
 public:
  explicit SendEditor(SendProcessor&);
  void paint(juce::Graphics&) override;
  void resized() override;

 private:
  void timerCallback() override;
  SendProcessor& proc_;
  juce::Label title_, channelLabel_, status_;
  juce::ComboBox channel_;
  juce::Colour statusDot_, signalDot_;
};
