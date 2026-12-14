cmake_minimum_required(VERSION 3.22)
project(AudiovibeSend VERSION 0.1.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

# AV_CORE_ONLY: JUCE'suz çekirdek + testler (Linux CI ve bulut makinesi).
option(AV_CORE_ONLY "Build only the JUCE-free core and its tests" OFF)
option(AV_DEV_ORIGINS "Also allow http://localhost:5173 (development builds)" OFF)
option(AV_TSAN "Build tests with ThreadSanitizer" OFF)

include(FetchContent)

add_library(av_core STATIC
  core/Resampler.cpp
  core/Frame.cpp
  core/Sha1Base64.cpp
  core/WsServer.cpp
  core/BridgePage.cpp
  core/Hub.cpp
)
target_include_directories(av_core PUBLIC core)
if(AV_DEV_ORIGINS)
  target_compile_definitions(av_core PUBLIC AV_DEV_ORIGINS=1)
endif()
find_package(Threads REQUIRED)
target_link_libraries(av_core PUBLIC Threads::Threads)
if(WIN32)
  target_link_libraries(av_core PUBLIC ws2_32)
endif()
if(AV_TSAN)
  target_compile_options(av_core PUBLIC -fsanitize=thread -g)
  target_link_options(av_core PUBLIC -fsanitize=thread)
endif()

if(AV_CORE_ONLY OR BUILD_TESTING)
  enable_testing()
  FetchContent_Declare(doctest
    GIT_REPOSITORY https://github.com/doctest/doctest.git
    GIT_TAG v2.4.12)
  # CMake 4 dropped < 3.5 compatibility that older dependencies still declare.
  set(CMAKE_POLICY_VERSION_MINIMUM 3.5)
  FetchContent_MakeAvailable(doctest)
  add_executable(av_tests
    tests/main.cpp
    tests/ring_test.cpp
    tests/resampler_test.cpp
    tests/frame_test.cpp
    tests/ws_test.cpp
    tests/hub_test.cpp
  )
  target_link_libraries(av_tests PRIVATE av_core doctest::doctest)
  add_test(NAME av_tests COMMAND av_tests)
  # Reaper-like load for the browser measurement (scripts/perf/measure.mjs --hub=sim); not a test.
  add_executable(hubsim tests/hubsim.cpp)
  target_link_libraries(hubsim PRIVATE av_core)
endif()

if(NOT AV_CORE_ONLY)
  add_subdirectory(plugin)
endif()
