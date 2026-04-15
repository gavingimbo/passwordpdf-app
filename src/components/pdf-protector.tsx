"use client";

import { useMemo, useRef, useState } from "react";
import { FileText, Lock, ShieldCheck, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  permissionPresetMeta,
  type PermissionPreset,
} from "@/lib/pdf-permissions";
import { cn, formatBytes } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const MAX_FILES = 20;

function dedupePdfFiles(files: File[]) {
  const seen = new Set<string>();

  return files.filter((file) => {
    const key = `${file.name}:${file.size}:${file.lastModified}`;

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function isPdfFile(file: File) {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );
}

export function PdfProtector() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [permissionPreset, setPermissionPreset] =
    useState<PermissionPreset>("view-only");
  const [dragActive, setDragActive] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const totalSize = useMemo(
    () => files.reduce((sum, file) => sum + file.size, 0),
    [files],
  );

  function addFiles(nextFiles: File[]) {
    const pdfFiles = nextFiles.filter(isPdfFile);
    const merged = dedupePdfFiles([...files, ...pdfFiles]).slice(0, MAX_FILES);

    if (pdfFiles.length !== nextFiles.length) {
      toast.error("Only PDF files can be added.");
    }

    if (merged.length === files.length && nextFiles.length > 0) {
      toast.message("Those PDFs are already in the queue.");
    }

    if (merged.length === MAX_FILES && files.length + pdfFiles.length > MAX_FILES) {
      toast.message(`Only the first ${MAX_FILES} PDFs were kept in the queue.`);
    }

    setFiles(merged);
    setError(null);
  }

  function removeFile(target: File) {
    setFiles((current) =>
      current.filter(
        (file) =>
          !(
            file.name === target.name &&
            file.size === target.size &&
            file.lastModified === target.lastModified
          ),
      ),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (files.length === 0) {
      setError("Add at least one PDF before protecting the batch.");
      return;
    }

    if (!password) {
      setError("Enter a password to protect the PDFs.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Password confirmation does not match.");
      return;
    }

    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    formData.append("password", password);
    formData.append("permissionPreset", permissionPreset);

    setIsSubmitting(true);
    setProgress(18);

    try {
      const response = await fetch("/api/protect", {
        method: "POST",
        body: formData,
      });

      setProgress(74);

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;

        throw new Error(payload?.error ?? "Unable to protect the selected PDFs.");
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = "protected-pdfs.zip";
      anchor.click();
      URL.revokeObjectURL(downloadUrl);

      setProgress(100);
      toast.success("Your protected PDF bundle is ready.");
    } catch (submissionError) {
      const message =
        submissionError instanceof Error
          ? submissionError.message
          : "Unable to protect the selected PDFs.";

      setError(message);
      toast.error(message);
      setProgress(0);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-[var(--accent)] shadow-sm">
            <ShieldCheck className="h-3.5 w-3.5" />
            PDF Password Protector
          </div>
          <div className="space-y-4">
            <h1 className="max-w-3xl font-[family-name:var(--font-display)] text-4xl leading-tight font-semibold tracking-tight text-slate-950 sm:text-5xl">
              Lock multiple PDFs in one pass without giving up a clean workflow.
            </h1>
            <p className="max-w-2xl text-base leading-7 text-[var(--muted-foreground)] sm:text-lg">
              Queue a batch of PDFs, set one password, choose the viewing policy,
              and download a ZIP of protected files with copying disabled.
            </p>
          </div>
        </div>

        <Card className="overflow-hidden border-0 bg-[linear-gradient(135deg,rgba(13,148,136,0.18),rgba(14,116,144,0.04))]">
          <CardContent className="flex h-full flex-col justify-between gap-6 p-6">
            <div className="space-y-2">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
                Batch defaults
              </p>
              <h2 className="text-2xl font-semibold text-slate-950">
                One password, one permission preset, one ZIP download.
              </h2>
            </div>
            <div className="grid gap-3 text-sm text-slate-700">
              <div className="rounded-2xl bg-white/80 p-4 shadow-sm">
                View only blocks printing, copying, and editing.
              </div>
              <div className="rounded-2xl bg-white/80 p-4 shadow-sm">
                Print disabled keeps printing off but still allows editing.
              </div>
              <div className="rounded-2xl bg-white/80 p-4 shadow-sm">
                Print enabled allows printing while copy remains blocked.
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Upload PDFs</CardTitle>
            <CardDescription>
              Drop multiple files here or browse your machine. The batch can hold up
              to {MAX_FILES} PDFs.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragActive(false);
                addFiles(Array.from(event.dataTransfer.files));
              }}
              className={cn(
                "group flex min-h-56 w-full flex-col items-center justify-center rounded-[2rem] border border-dashed px-6 text-center transition",
                dragActive
                  ? "border-[var(--accent)] bg-[var(--surface-strong)]"
                  : "border-[color:var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] hover:bg-[var(--surface-strong)]",
              )}
            >
              <div className="mb-4 rounded-full bg-white p-4 shadow-sm">
                <Upload className="h-6 w-6 text-[var(--accent)]" />
              </div>
              <div className="space-y-2">
                <p className="text-lg font-semibold text-slate-950">
                  Drag PDFs here
                </p>
                <p className="text-sm text-[var(--muted-foreground)]">
                  or click to browse and add multiple files at once.
                </p>
              </div>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              className="hidden"
              onChange={(event) => {
                addFiles(Array.from(event.target.files ?? []));
                event.target.value = "";
              }}
            />

            <div className="rounded-3xl border border-[color:var(--border)] bg-white/70 p-4">
              <div className="flex items-center justify-between gap-4 border-b border-[color:var(--border)] pb-3">
                <div>
                  <p className="text-sm font-semibold text-slate-950">
                    Batch queue
                  </p>
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {files.length} file{files.length === 1 ? "" : "s"} selected
                  </p>
                </div>
                <div className="text-right text-sm text-[var(--muted-foreground)]">
                  <p>Total size</p>
                  <p className="font-semibold text-slate-950">{formatBytes(totalSize)}</p>
                </div>
              </div>

              {files.length === 0 ? (
                <div className="flex min-h-44 flex-col items-center justify-center gap-2 text-center">
                  <FileText className="h-7 w-7 text-[var(--muted-foreground)]" />
                  <p className="text-sm font-medium text-slate-900">
                    No PDFs queued yet
                  </p>
                  <p className="max-w-sm text-sm text-[var(--muted-foreground)]">
                    Add your files first, then choose the password and permissions on
                    the right.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {files.map((file) => (
                    <div
                      key={`${file.name}-${file.lastModified}-${file.size}`}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-[color:var(--border)] bg-white px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-950">
                          {file.name}
                        </p>
                        <p className="text-sm text-[var(--muted-foreground)]">
                          {formatBytes(file.size)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-9 w-9 rounded-full p-0"
                        onClick={() => removeFile(file)}
                        aria-label={`Remove ${file.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Protection settings</CardTitle>
            <CardDescription>
              The same password and permissions will be applied across the whole
              batch.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </div>
            </div>

            <div className="space-y-3">
              <Label>Permission preset</Label>
              <RadioGroup
                value={permissionPreset}
                onValueChange={(value) =>
                  setPermissionPreset(value as PermissionPreset)
                }
              >
                {Object.entries(permissionPresetMeta).map(([value, meta]) => (
                  <label
                    key={value}
                    className={cn(
                      "flex cursor-pointer items-start gap-4 rounded-2xl border p-4 transition",
                      permissionPreset === value
                        ? "border-[var(--accent)] bg-[var(--surface-strong)]"
                        : "border-[color:var(--border)] bg-white hover:border-[var(--accent)]",
                    )}
                  >
                    <RadioGroupItem value={value} className="mt-1" />
                    <div className="space-y-1">
                      <p className="font-semibold text-slate-950">{meta.label}</p>
                      <p className="text-sm leading-6 text-[var(--muted-foreground)]">
                        {meta.description}
                      </p>
                    </div>
                  </label>
                ))}
              </RadioGroup>
            </div>

            <div className="rounded-3xl border border-[color:var(--border)] bg-[var(--surface-muted)] p-4">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-white p-2 shadow-sm">
                  <Lock className="h-4 w-4 text-[var(--accent)]" />
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-slate-950">Copying stays blocked</p>
                  <p className="text-sm leading-6 text-[var(--muted-foreground)]">
                    Every preset disables content extraction. Only the print and edit
                    rules change between the three options.
                  </p>
                </div>
              </div>
            </div>

            {error ? (
              <Alert variant="destructive">
                <AlertTitle>Unable to protect this batch</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm text-[var(--muted-foreground)]">
                <span>Processing progress</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} />
            </div>

            <Button
              type="submit"
              className="h-12 w-full rounded-2xl text-base"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Protecting PDFs..." : "Protect PDFs and Download ZIP"}
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
