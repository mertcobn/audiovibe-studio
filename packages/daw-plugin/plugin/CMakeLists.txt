# JUCE 8 (Starter licence: free under 20 000 $ yearly revenue; spec §5.7). Pinned on purpose: JUCE 9's
# licence was not checked.
FetchContent_Declare(juce
  GIT_REPOSITORY https://github.com/juce-framework/JUCE.git
  GIT_TAG 8.0.15
  GIT_SHALLOW TRUE)
FetchContent_MakeAvailable(juce)

if(APPLE)
  set(AV_FORMATS AU VST3)
else()
  set(AV_FORMATS VST3)
endif()

juce_add_plugin(AudiovibeSend
  COMPANY_NAME "Audio Vibe"
  COMPANY_WEBSITE "https://audiovibe.dev"
  BUNDLE_ID dev.audiovibe.send
  PLUGIN_MANUFACTURER_CODE Avib
  PLUGIN_CODE AvSd
  FORMATS ${AV_FORMATS}
  PRODUCT_NAME "audiovibe Send"
  IS_SYNTH FALSE
  NEEDS_MIDI_INPUT FALSE
  NEEDS_MIDI_OUTPUT FALSE
  IS_MIDI_EFFECT FALSE
  EDITOR_WANTS_KEYBOARD_FOCUS FALSE
  COPY_PLUGIN_AFTER_BUILD FALSE
  AU_MAIN_TYPE kAudioUnitType_Effect
  VST3_CATEGORIES Fx Tools)

target_sources(AudiovibeSend PRIVATE Processor.cpp Editor.cpp)
# The VST3 SDK's interface headers (bundled with JUCE): the track number listener in Processor.cpp.
target_include_directories(AudiovibeSend PRIVATE ${juce_SOURCE_DIR}/modules/juce_audio_processors_headless/format_types/VST3_SDK)
target_compile_definitions(AudiovibeSend PUBLIC
  JUCE_WEB_BROWSER=0
  JUCE_USE_CURL=0
  JUCE_VST3_CAN_REPLACE_VST2=0
  JUCE_DISPLAY_SPLASH_SCREEN=0)
target_link_libraries(AudiovibeSend
  PRIVATE av_core juce::juce_audio_utils
  PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_lto_flags juce::juce_recommended_warning_flags)
