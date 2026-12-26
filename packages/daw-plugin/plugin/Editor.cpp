#include "Editor.h"

#include "Processor.h"

namespace {
// The plugin draws itself; the site's colour tokens do not apply here (spec §9).
const juce::Colour kBg(0xff16171a), kText(0xffd8d8d8), kDim(0xff7a7d85), kOn(0xff3ccf5a), kWarn(0xffe0a030),
    kErr(0xffe05050);
constexpr int kAutoId = 2000, kOffId = 1000;
}

SendEditor::SendEditor(SendProcessor& p) : AudioProcessorEditor(p), proc_(p) {
  title_.setText("audiovibe Send", juce::dontSendNotification);
  title_.setFont(juce::FontOptions(15.0f, juce::Font::bold));
  channelLabel_.setText("Channel", juce::dontSendNotification);
  for (auto* l : {&title_, &channelLabel_, &status_}) {
    l->setColour(juce::Label::textColourId, kText);
    addAndMakeVisible(l);
  }
  status_.setColour(juce::Label::textColourId, kDim);
  // Auto: the DAW's track number (VST3), else the order the plugins opened (Logic); shown as "Auto (5)".
  channel_.addItem("Auto", kAutoId);
  channel_.addItem("Off", kOffId);
  for (int i = 1; i <= kMaxChannel + 1; ++i) channel_.addItem(juce::String(i), i);
  channel_.setSelectedId(proc_.isAuto() ? kAutoId : proc_.channel() < 0 ? kOffId : proc_.channel() + 1, juce::dontSendNotification);
  channel_.onChange = [this] {
    const int id = channel_.getSelectedId();
    if (id == kAutoId) proc_.setAuto();
    else proc_.setChannel(id == kOffId ? -1 : id - 1);
  };
  addAndMakeVisible(channel_);
  setSize(260, 110);
  timerCallback();
  startTimerHz(10);
}

void SendEditor::timerCallback() {
  const Slot& s = proc_.slot();
  const int ch = proc_.channel();
  const juce::String autoText = ch >= 0 ? "Auto (" + juce::String(ch + 1) + ")" : "Auto";
  if (channel_.getItemText(0) != autoText) channel_.changeItemText(kAutoId, autoText);
  if (proc_.isAuto() && channel_.getText() != autoText) channel_.setText(autoText, juce::dontSendNotification);
  juce::String text;
  if (s.unsupported) { text = "Unsupported rate"; statusDot_ = kErr; }
  else if (ch >= 0 && s.inUse) { text = "Channel " + juce::String(ch + 1) + " in use"; statusDot_ = kErr; }
  else if (proc_.connected()) { text = "Connected"; statusDot_ = kOn; }
  else { text = "Waiting"; statusDot_ = kWarn; }
  status_.setText(text, juce::dontSendNotification);
  signalDot_ = s.signal ? kOn : kDim.darker();
  repaint();
}

void SendEditor::paint(juce::Graphics& g) {
  g.fillAll(kBg);
  const auto st = status_.getBounds();
  g.setColour(statusDot_);
  g.fillEllipse((float)st.getX() - 14, (float)st.getCentreY() - 4, 8, 8);
  g.setColour(signalDot_);
  g.fillEllipse((float)getWidth() - 22, 18, 8, 8);
}

void SendEditor::resized() {
  title_.setBounds(10, 8, 200, 24);
  channelLabel_.setBounds(10, 42, 70, 24);
  channel_.setBounds(82, 42, 90, 24);
  status_.setBounds(30, 76, 220, 24);
}
