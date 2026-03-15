"use client";

import { useEffect, useRef, useState } from "react";

type ResultType = {
  name: string;
  story: string;
  suggestions: string[];
};

type ChatMessage = {
  role: "user" | "assistant";
  text: string;
};

type CollectionItem = {
  name: string;
  image: string;
};

export default function VoicesApp() {
  const [loading, setLoading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [result, setResult] = useState<ResultType | null>(null);
  const [lang, setLang] = useState("English");
  const [question, setQuestion] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [uploadedMimeType, setUploadedMimeType] = useState("image/jpeg");
  const [collection, setCollection] = useState<CollectionItem[]>([]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const skipLanguageEffectRef = useRef(true);

  const getSpeechLang = (language: string) => {
    if (language === "Hindi") return "hi-IN";
    if (language === "French") return "fr-FR";
    if (language === "Spanish") return "es-ES";
    return "en-US";
  };

  const speakText = (text: string, language: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = getSpeechLang(language);

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const processMonument = async (
    imageData: string,
    language: string,
    mimeType: string,
    addToCollection: boolean
  ) => {
    const res = await fetch("/api/process", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image: imageData,
        language,
        mimeType,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Failed to process monument");
    }

    setResult(data);

    if (addToCollection && data.name && imageData) {
      setCollection((prev) => {
        const alreadyExists = prev.some((item) => item.name === data.name);
        if (alreadyExists) return prev;
        return [...prev, { name: data.name, image: imageData }];
      });
    }

    if (data.story) {
      speakText(data.story, language);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setResult(null);
    setQuestion("");
    setChatHistory([]);

    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = async () => {
      try {
        const imageData = reader.result as string;
        setUploadedImage(imageData);
        setUploadedMimeType(file.type || "image/jpeg");

        await processMonument(imageData, lang, file.type || "image/jpeg", true);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
  };

  const handleAskQuestion = async () => {
    const finalQuestion = question.trim();
    if (!result || !finalQuestion || asking) return;

    setAsking(true);
    setQuestion("");

    setChatHistory((prev) => [...prev, { role: "user", text: finalQuestion }]);

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          monumentName: result.name,
          monumentStory: result.story,
          question: finalQuestion,
          language: lang,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to answer question");
      }

      if (data.answer) {
        setChatHistory((prev) => [...prev, { role: "assistant", text: data.answer }]);
        speakText(data.answer, lang);
      }
    } catch (err) {
      console.error(err);
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", text: "I could not answer that question right now." },
      ]);
    } finally {
      setAsking(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory]);

  useEffect(() => {
    if (skipLanguageEffectRef.current) {
      skipLanguageEffectRef.current = false;
      return;
    }

    if (!uploadedImage || !result) return;

    const refreshLanguage = async () => {
      try {
        setLoading(true);
        setChatHistory([]);
        setQuestion("");

        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        setIsSpeaking(false);

        await processMonument(uploadedImage, lang, uploadedMimeType, false);
      } catch (err) {
        console.error("Language switch failed:", err);
      } finally {
        setLoading(false);
      }
    };

    refreshLanguage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  return (
    <div className="min-h-screen text-white bg-[radial-gradient(circle_at_top_left,_rgba(245,158,11,0.18),_transparent_22%),radial-gradient(circle_at_top_right,_rgba(99,102,241,0.20),_transparent_28%),radial-gradient(circle_at_bottom_left,_rgba(236,72,153,0.14),_transparent_24%),linear-gradient(135deg,_#09090b_0%,_#111827_45%,_#1e1b4b_100%)]">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-[0.28em] text-amber-300">
              VOICES OF THE PAST
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-zinc-300/80">
              Hear monuments tell their own stories
            </p>
          </div>

          <select
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className="rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm text-white outline-none backdrop-blur-md transition focus:border-amber-300"
          >
            <option className="text-black">English</option>
            <option className="text-black">Hindi</option>
            <option className="text-black">French</option>
            <option className="text-black">Spanish</option>
          </select>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {!result ? (
          <div className="grid min-h-[72vh] place-items-center">
            <label className="group w-full max-w-4xl cursor-pointer rounded-[2rem] border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-xl transition hover:border-amber-300/50 hover:bg-white/10">
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[1.5rem] border border-dashed border-white/15 bg-black/20 text-center">
                <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-amber-400/15 text-5xl shadow-[0_0_40px_rgba(251,191,36,0.25)]">
                  📸
                </div>

                <h2 className="text-3xl sm:text-4xl font-semibold text-amber-300">
                  Upload a Monument
                </h2>

                <p className="mt-3 max-w-lg text-sm sm:text-base text-zinc-300">
                  Discover history through image, voice, and conversation
                </p>

                <div className="mt-6 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 px-7 py-3 text-sm font-semibold text-black transition group-hover:scale-105">
                  {loading ? "Scanning monument..." : "Choose Image"}
                </div>

                <input
                  type="file"
                  className="hidden"
                  onChange={handleUpload}
                  accept="image/*"
                  capture="environment"
                />
              </div>
            </label>
          </div>
        ) : (
          <div className="space-y-8">
            {loading && (
              <div className="rounded-2xl border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
                Updating content in {lang}...
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="space-y-6">
                <div
                  className={`overflow-hidden rounded-[2rem] border bg-white/5 shadow-2xl backdrop-blur-xl transition-all duration-500 ${
                    isSpeaking
                      ? "border-amber-300/60 shadow-[0_0_35px_rgba(251,191,36,0.35)] scale-[1.01]"
                      : "border-white/10 shadow-black/40"
                  }`}
                >
                  {uploadedImage && (
                    <div className="relative">
                      <img
                        src={uploadedImage}
                        alt={result.name}
                        className="h-[280px] w-full object-cover sm:h-[360px] lg:h-[430px]"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />

                      {isSpeaking && (
                        <div className="absolute inset-0 animate-pulse bg-amber-300/10" />
                      )}

                      <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6">
                        <p className="mb-2 text-xs uppercase tracking-[0.35em] text-amber-200/90">
                          Identified Monument
                        </p>

                        <h2 className="text-3xl sm:text-4xl font-semibold text-white drop-shadow-lg">
                          {result.name}
                        </h2>

                        <div className="mt-4 flex gap-1">
                          {[...Array(10)].map((_, i) => (
                            <div
                              key={i}
                              className={`w-1.5 rounded-full bg-amber-300 transition-all duration-300 ${
                                isSpeaking ? "h-12 animate-pulse" : "h-8 opacity-70"
                              }`}
                              style={{ animationDelay: `${i * 0.08}s` }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-[2rem] border border-white/10 bg-white/5 p-5 shadow-xl backdrop-blur-xl sm:p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-semibold uppercase tracking-[0.25em] text-zinc-300">
                      Nearby Connections
                    </h3>

                    <button
                      onClick={() => {
                        setResult(null);
                        setQuestion("");
                        setChatHistory([]);
                        setUploadedImage(null);
                        if (typeof window !== "undefined" && "speechSynthesis" in window) {
                          window.speechSynthesis.cancel();
                        }
                        setIsSpeaking(false);
                      }}
                      className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-xs text-zinc-200 transition hover:border-amber-300/40 hover:bg-white/10"
                    >
                      Scan Another
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {result.suggestions?.map((place: string) => (
                      <div
                        key={place}
                        className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-zinc-100 transition hover:border-amber-300/30 hover:bg-white/10"
                      >
                        {place}
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="space-y-6">
                <div className="rounded-[2rem] border border-white/10 bg-white/5 p-5 shadow-2xl backdrop-blur-xl sm:p-6">
                  <p className="mb-3 text-sm font-semibold uppercase tracking-[0.25em] text-zinc-300">
                    Monument Story
                  </p>
                  <p className="text-lg sm:text-xl leading-relaxed italic text-zinc-50">
                    "{result.story}"
                  </p>
                </div>

                <div className="rounded-[2rem] border border-white/10 bg-white/5 p-5 shadow-2xl backdrop-blur-xl sm:p-6">
                  <h3 className="mb-4 text-lg sm:text-xl font-semibold text-amber-300">
                    Ask a Question
                  </h3>

                  <div className="mb-5 flex flex-col gap-3 sm:flex-row">
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !asking && question.trim()) {
                          handleAskQuestion();
                        }
                      }}
                      placeholder="Ask this monument something..."
                      className="flex-1 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none transition placeholder:text-zinc-400 focus:border-amber-300"
                    />

                    <button
                      onClick={() => handleAskQuestion()}
                      disabled={asking || !question.trim()}
                      className="rounded-2xl bg-gradient-to-r from-amber-300 to-orange-400 px-5 py-3 font-semibold text-black transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-300"
                    >
                      {asking ? "Asking..." : "Ask"}
                    </button>
                  </div>

                  <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
                    {chatHistory.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-5 text-sm text-zinc-300">
                        Start a conversation with this monument.
                      </div>
                    ) : (
                      chatHistory.map((message, index) => (
                        <div
                          key={index}
                          className={`flex ${
                            message.role === "user" ? "justify-end" : "justify-start"
                          }`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-lg ${
                              message.role === "user"
                                ? "bg-gradient-to-r from-amber-300 to-orange-400 text-black"
                                : "border border-white/10 bg-black/20 text-zinc-100"
                            }`}
                          >
                            <p className="mb-1 text-[11px] uppercase tracking-[0.2em] opacity-70">
                              {message.role === "user" ? "You" : result.name}
                            </p>
                            <p className="leading-relaxed">{message.text}</p>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={chatEndRef} />
                  </div>
                </div>
              </section>
            </div>

            <section className="rounded-[2rem] border border-white/10 bg-white/5 p-5 shadow-2xl backdrop-blur-xl sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-lg sm:text-xl font-semibold text-amber-300">
                    Your Collection
                  </h3>
                  <p className="text-sm text-zinc-300">
                    Monuments you have discovered so far
                  </p>
                </div>
                <span className="rounded-full bg-black/20 px-3 py-1 text-sm text-zinc-200">
                  {collection.length} saved
                </span>
              </div>

              {collection.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-6 text-sm text-zinc-300">
                  No monuments collected yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {collection.map((item, index) => (
                    <div
                      key={`${item.name}-${index}`}
                      className="overflow-hidden rounded-2xl border border-white/10 bg-black/20 transition hover:border-amber-300/40 hover:bg-white/10"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-40 w-full object-cover"
                      />
                      <div className="p-4">
                        <p className="font-medium text-white">{item.name}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}