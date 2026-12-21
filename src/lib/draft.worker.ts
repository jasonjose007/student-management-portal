import {
  env,
  pipeline,
  type Text2TextGenerationPipeline,
} from "@huggingface/transformers";
import {
  reviewedCandidate,
  draftPrompt,
  MODEL_ID,
  MODEL_REVISION,
} from "./draft-assistant";

env.allowLocalModels = false;
if (env.backends.onnx.wasm) {
  // Vercel previews do not need cross-origin isolation for this worker.
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.proxy = false;
}

let model: Promise<Text2TextGenerationPipeline> | undefined;
let running = false;

self.addEventListener("message", async (event: MessageEvent<unknown>) => {
  const input = event.data as { kind?: unknown; tone?: unknown } | null;
  if (
    running ||
    !input ||
    (input.kind !== "report" &&
      input.kind !== "attendance" &&
      input.kind !== "announcement") ||
    (input.tone !== "friendly" && input.tone !== "formal")
  )
    return;

  running = true;
  try {
    if (!model) {
      self.postMessage({
        type: "progress",
        label: "Downloading the on-device model…",
      });
      model = pipeline("text2text-generation", MODEL_ID, {
        revision: MODEL_REVISION,
        device: "wasm",
        dtype: "q8",
        progress_callback: (p) => {
          if (p.status === "progress" && p.file.endsWith(".onnx")) {
            self.postMessage({
              type: "progress",
              label: `Downloading the on-device model… ${Math.round(p.progress)}%`,
            });
          }
        },
      }).catch((error) => {
        model = undefined;
        throw error;
      });
    }
    const generate = await model;
    self.postMessage({
      type: "progress",
      label: "Writing a draft on this device…",
    });
    const output = await generate(
      draftPrompt({ kind: input.kind, tone: input.tone }),
      {
        max_new_tokens: 40,
        do_sample: false,
        num_beams: 3,
        repetition_penalty: 1.07,
      },
    );
    let draft: string;
    try {
      const first = output[0];
      const words = Array.isArray(first)
        ? first[0]?.generated_text
        : first?.generated_text;
      draft = reviewedCandidate(
        input.kind,
        typeof words === "string" ? words : "",
      );
    } catch {
      self.postMessage({
        type: "error",
        message:
          "The model didn’t produce a usable draft. Choose another tone or write it manually.",
      });
      return;
    }
    self.postMessage({ type: "result", draft });
  } catch {
    self.postMessage({
      type: "error",
      message:
        "The on-device model could not run. Check your connection, try another browser, or write the message manually.",
    });
  } finally {
    running = false;
  }
});
