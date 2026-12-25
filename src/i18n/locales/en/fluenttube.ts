export const fluenttube = {
  title: "FluentTube AI · English Practice with Local Video",
  description:
    "I built FluentTube to practise English with my own videos. I can replay sentences during dictation, record myself and compare my pronunciation with the original audio. I added British English IPA transcriptions and diagrams showing where to place the tongue and lips.",
  featuresTitle: "Practice tools",
  screenshotsTitle: "Inside FluentTube",
  screenshotsNote:
    "I used a demo library for these screenshots. The dictation exercise uses a still from my Kerr simulation.",
  captions: [
    "The video library shows where to resume each lesson.",
    "FluentTube highlights the first five words I typed correctly.",
    "In the Phonetics Lab, I can compare how the tongue moves for “ship” and “sheep”.",
  ],
  features: [
    "Import local MP4 or WebM files, transcribe on your computer and practice with native playback, sentence loops and speed controls. Long imports resume from completed five-minute checkpoints.",
    "Listen → Write → Speak: dictation checks completed words in sentence order, recognises contractions and hyphenated words, and reveals successive letters as hints.",
    "Inspect words offline: British IPA, English meanings, parts of speech and available examples. Contextual uses appear first.",
    "Read continuous British sentence IPA while shadowing and select alternative dictionary readings. Record yourself, compare audio and review recognised words, timing and experimental pitch contours.",
    "Explore the Phonetics Lab with sound guides, articulation diagrams, listening quizzes, scheduled reviews and a guided course.",
    "Search and filter your library, resume practice, review completed videos and remove videos with confirmation. On desktop, the video stays visible above the scrolling sentence list.",
    "Optionally request a Spanish translation followed by English explanations, vocabulary, idioms, phrasal verbs and British connected-speech tips from a configured cloud tutor.",
  ],
  study: {
    problem:
      "Turn personally chosen English videos into focused listening, dictation and speaking practice. Local MP4/WebM imports replace URL-based imports; media, transcripts and progress stay on the computer, with optional online assistance clearly separated.",
    architecture: [
      "React and TypeScript with TanStack Query for server state, Zustand for practice state, and a charcoal and blue Tailwind CSS interface.",
      "FastAPI owns scoring and persistence. A bounded background queue processes imports with Faster-Whisper on CPU or optional NVIDIA CUDA; completed five-minute transcription parts are checkpointed.",
      "FFmpeg and ffprobe inspect media and extract audio. Native local playback uses a cached copy for fragmented MP4 without re-encoding, preserving the original.",
      "SQLite with WAL and foreign keys stores the library and progress. Bundled British IPA and WordNet data power word inspection and sentence pronunciation without runtime dictionary downloads.",
      "An optional cloud tutor receives sentence context or vocabulary when used. Local practice needs no API key; browser drafts and preferences are stored separately from SQLite.",
    ],
    tradeoff:
      "After the initial speech model is cached, local imports and playback work offline, but transcription speed depends on hardware. Cloud tutor requests send text to the configured provider, and optional reference speech uses an online voice. Dictionary coverage is finite; British sentence IPA is a broad reference independent of the recording, and speaking feedback does not grade individual phonemes or certify an accent.",
    lesson:
      "Checkpoint long media jobs and distinguish durable library data from browser drafts. Keep dictionary guidance, experimental speaking feedback and optional cloud explanations explicit so learners understand what each tool can assess.",
  },
  requestFlow:
    "Selecting a local file starts an import through FastAPI. The background worker inspects media, extracts audio and checkpoints Faster-Whisper transcription. SQLite stores the sentences and progress; React loads them for Listen → Write → Speak. Word inspection uses bundled data, while tutor text leaves the device only when that optional feature is used.",
  validateNext:
    "Validate import recovery after a restart, sentence alignment, dictation with contractions and hyphenated words, IPA variants and missing dictionary entries, microphone permissions and mobile layouts. Measure transcription on the target CPU/GPU and treat pitch feedback as experimental.",
};
