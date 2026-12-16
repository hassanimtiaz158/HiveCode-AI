import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../services/api";
import { transcribeAudio } from "../../../services/voiceService";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("transcribeAudio()", () => {
  it("uploads the audio blob via FormData to /api/v1/voice/transcribe", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "success",
        text: "Build a leather shop in Lahore.",
        language_code: "eng",
      }),
    });

    const result = await transcribeAudio(new Blob(["audio"], { type: "audio/webm" }), "en");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/voice/transcribe");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
    expect(result.transcript).toBe("Build a leather shop in Lahore.");
    expect(result.language).toBe("eng");
    expect(result.simulated).toBe(false);
  });

  it("throws ApiError with backend detail when transcription fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
      json: async () => ({ detail: "ElevenLabs API key missing" }),
    });

    await expect(transcribeAudio(new Blob(["audio"]))).rejects.toMatchObject({
      status: 503,
      detail: "ElevenLabs API key missing",
    });
    await expect(transcribeAudio(new Blob(["audio"]))).rejects.toBeInstanceOf(ApiError);
  });
});
