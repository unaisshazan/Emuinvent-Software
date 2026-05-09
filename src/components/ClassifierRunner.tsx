"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import EmuBrandLogo from "@/components/EmuBrandLogo";
import * as tmImage from "@teachablemachine/image";
import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { deleteProject, type ProjectPayload } from "@/lib/project-storage";
import { filesFromTeachableMachineZip } from "@/lib/tm-zip";

type Prediction = { className: string; probability: number };

/** TM `loadFromFiles` models only set `.model`; library `dispose()` calls missing `truncatedModel`. */
function disposeTeachableModel(net: tmImage.CustomMobileNet | null) {
  if (!net) return;
  try {
    net.model?.dispose();
  } catch {
    /* ignore */
  }
}

export default function ClassifierRunner({
  slug,
  project,
}: {
  slug: string;
  project: ProjectPayload;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<"loading" | "ready" | "live" | "error">(
    "loading",
  );
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [labelsPreview, setLabelsPreview] = useState<string[]>([]);

  const modelRef = useRef<tmImage.CustomMobileNet | null>(null);
  const webcamRef = useRef<tmImage.Webcam | null>(null);
  const rafRef = useRef<number | null>(null);
  const webcamWrapRef = useRef<HTMLDivElement>(null);
  const predictLoopRef = useRef<() => Promise<void>>(async () => {});

  const stopLoop = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    predictLoopRef.current = async () => {
      const webcam = webcamRef.current;
      const model = modelRef.current;
      if (!webcam || !model) return;
      webcam.update();
      try {
        const pred = await model.predict(webcam.canvas);
        setPredictions(
          [...pred].sort((a, b) => b.probability - a.probability),
        );
      } catch {
        /* ignore frame errors */
      }
      rafRef.current = requestAnimationFrame(() =>
        void predictLoopRef.current(),
      );
    };
  }, []);

  useEffect(() => {
    let alive = true;
    stopLoop();
    webcamRef.current?.stop();
    webcamRef.current = null;
    disposeTeachableModel(modelRef.current);
    modelRef.current = null;
    const wrapEl = webcamWrapRef.current;
    if (wrapEl) wrapEl.innerHTML = "";
    startTransition(() => {
      setPhase("loading");
      setPredictions([]);
      setErrMsg(null);
    });

    (async () => {
      try {
        const files = await filesFromTeachableMachineZip(project.modelZip);
        const model = await tmImage.loadFromFiles(
          files.model,
          files.weights,
          files.metadata,
        );
        if (!alive) {
          disposeTeachableModel(model);
          return;
        }
        modelRef.current = model;
        setLabelsPreview(model.getClassLabels());
        setPhase("ready");
      } catch {
        if (alive) {
          setErrMsg(
            "This browser could not load the model. Check the ZIP and try again.",
          );
          setPhase("error");
        }
      }
    })();

    return () => {
      alive = false;
      stopLoop();
      webcamRef.current?.stop();
      webcamRef.current = null;
      disposeTeachableModel(modelRef.current);
      modelRef.current = null;
      const w = webcamWrapRef.current;
      if (w) w.innerHTML = "";
    };
  }, [project.modelZip, stopLoop]);

  const startWebcam = useCallback(async () => {
    const model = modelRef.current;
    if (!model) return;
    setErrMsg(null);
    try {
      const flip = true;
      const webcam = new tmImage.Webcam(320, 320, flip);
      await webcam.setup();
      await webcam.play();
      webcamRef.current = webcam;
      // `webcamWrapRef` only exists when `phase === "live"`, so commit that
      // state first; otherwise `appendChild` never runs and the preview stays black.
      flushSync(() => {
        setPhase("live");
      });
      const wrap = webcamWrapRef.current;
      if (wrap) {
        wrap.innerHTML = "";
        wrap.appendChild(webcam.canvas);
        webcam.canvas.className =
          "block h-auto max-h-[min(70vh,480px)] w-full max-w-full rounded-xl border border-slate-200 shadow-md";
      }
      stopLoop();
      rafRef.current = requestAnimationFrame(() =>
        void predictLoopRef.current(),
      );
    } catch {
      setErrMsg(
        "Camera permission was blocked or no camera is available. Allow access and retry.",
      );
    }
  }, [stopLoop]);

  useEffect(() => {
    return () => {
      stopLoop();
      webcamRef.current?.stop();
    };
  }, [stopLoop]);

  if (phase === "loading") {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-slate-600">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-emu-forest border-t-transparent" />
        <p className="text-sm">Loading emuinvent model…</p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-800">
        <p className="text-sm">{errMsg}</p>
        <Link
          href="/"
          className="mt-4 inline-block text-sm font-medium text-emu-forest underline decoration-emu-forest/40 underline-offset-2 hover:text-emu-forest-mid"
        >
          Back to setup
        </Link>
      </div>
    );
  }

  const top = predictions[0];

  return (
    <div className="space-y-8">
      <EmuBrandLogo variant="inline" href="/" />

      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {project.logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.logoDataUrl}
              alt=""
              className="h-14 w-14 rounded-xl border border-slate-200 object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-200 bg-emu-forest/10 text-lg font-bold text-emu-forest">
              {project.name.slice(0, 1).toUpperCase() || "?"}
            </div>
          )}
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              {project.name}
            </h1>
            <p className="font-mono text-xs text-slate-500">/{slug}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link
            href={`/?edit=${encodeURIComponent(slug)}`}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            Edit
          </Link>
          <button
            type="button"
            onClick={() => {
              if (
                !confirm(
                  `Delete "${project.name}"? It will be removed on this device and from Firebase if you own it.`,
                )
              ) {
                return;
              }
              void (async () => {
                await deleteProject(slug);
                router.push("/");
              })();
            }}
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 transition hover:bg-red-100"
          >
            Delete
          </button>
          <Link
            href="/"
            className="rounded-lg bg-emu-forest px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-emu-forest-mid"
          >
            New project
          </Link>
        </div>
      </header>

      {phase === "ready" ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Classes in this model
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {labelsPreview.map((label) => (
              <li
                key={label}
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1 text-sm text-slate-700"
              >
                {label}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => void startWebcam()}
            className="mt-6 w-full rounded-lg bg-emu-forest py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emu-forest-mid sm:w-auto sm:px-8"
          >
            Start webcam
          </button>
          {errMsg ? (
            <p className="mt-3 text-sm text-amber-800">{errMsg}</p>
          ) : null}
        </div>
      ) : null}

      {phase === "live" ? (
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
          <div>
            <h2 className="mb-3 text-sm font-medium text-slate-600">Camera</h2>
            <div
              ref={webcamWrapRef}
              className="flex min-h-[200px] items-center justify-center rounded-xl border border-slate-200 bg-white p-4 shadow-inner"
            />
          </div>
          <div>
            <h2 className="mb-3 text-sm font-medium text-slate-600">
              Live predictions
            </h2>
            {top ? (
              <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm ring-1 ring-emu-forest/10">
                <p className="text-xs font-semibold uppercase tracking-wider text-emu-forest">
                  Top match
                </p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">
                  {top.className}
                </p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-emu-forest">
                  {(top.probability * 100).toFixed(1)}%
                </p>
              </div>
            ) : null}
            <ul className="space-y-3">
              {predictions.map((p, i) => {
                const pct = p.probability * 100;
                const width = `${Math.min(100, Math.max(0, pct)).toFixed(1)}%`;
                const isTop = i === 0;
                return (
                  <li
                    key={p.className}
                    className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"
                  >
                    <div className="mb-2 flex justify-between text-sm">
                      <span
                        className={
                          isTop
                            ? "font-semibold text-slate-900"
                            : "text-slate-600"
                        }
                      >
                        {p.className}
                      </span>
                      <span className="tabular-nums text-slate-500">
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={
                          isTop
                            ? "h-full rounded-full bg-emu-forest transition-[width] duration-150"
                            : "h-full rounded-full bg-slate-300 transition-[width] duration-150"
                        }
                        style={{ width }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
