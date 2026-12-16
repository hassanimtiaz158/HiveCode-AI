import { ApiError } from "./api";

export async function transcribeAudio(audioBlob, languageHint = null) {
  const formData = new FormData();
  formData.append("audio_file", audioBlob, "recording.webm");
  if (languageHint) {
    formData.append("language_hint", languageHint);
  }

  const res = await fetch("/api/v1/voice/transcribe", {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => undefined);
    throw new ApiError(res.status, body?.detail || res.statusText || "Transcription failed");
  }

  const data = await res.json();
  return {
    transcript: data.text || "",
    language: data.language_code || "en",
    simulated: false,
    raw: data,
  };
}
