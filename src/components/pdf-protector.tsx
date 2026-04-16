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
    <div className="mx-auto w-full max-w-screen-xl px-4 py-6">
      <header className="mb-6 space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          PDF Password Protector
        </div>
        <div className="space-y-3">
          <h1 className="max-w-3xl text-2xl font-semibold leading-relaxed md:text-4xl">
            Protect multiple PDFs with one password and clean, mobile-first controls.
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            Upload a batch, choose the permission level, and download a ZIP with
            every file protected and content copying disabled.
          </p>
        </div>
      </header>

      <main className="space-y-6">
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="grid gap-4 p-4 md:grid-cols-3 md:p-6">
            <div className="rounded-2xl border bg-background p-4">
              <h2 className="text-lg font-medium">View only</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Opens with the password but blocks printing, copying, and editing.
              </p>
            </div>
            <div className="rounded-2xl border bg-background p-4">
              <h2 className="text-lg font-medium">Print disabled</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Keeps printing and content extraction off while still allowing edits.
              </p>
            </div>
            <div className="rounded-2xl border bg-background p-4">
              <h2 className="text-lg font-medium">Print enabled</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Allows printing while keeping editing and content extraction blocked.
              </p>
            </div>
          </CardContent>
        </Card>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-6"
        >
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle>Upload PDFs</CardTitle>
              <CardDescription>
                Add up to {MAX_FILES} PDFs. On mobile and desktop the same batch
                settings will apply to every file.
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
                  "flex min-h-56 w-full flex-col items-center justify-center rounded-2xl border border-dashed px-4 text-center transition-all duration-200 ease-in-out",
                  dragActive
                    ? "border-primary bg-muted"
                    : "border-border bg-card hover:border-primary hover:bg-muted",
                )}
              >
                <div className="mb-4 rounded-full border bg-background p-4">
                  <Upload className="size-6 text-primary" />
                </div>
                <div className="space-y-2">
                  <p className="text-lg font-medium">Drag PDFs here</p>
                  <p className="text-sm text-muted-foreground">
                    Or tap to browse and add multiple files at once.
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

              <div className="rounded-2xl border bg-background p-4">
                <div className="flex items-center justify-between gap-4 border-b pb-3">
                  <div>
                    <p className="text-sm font-medium">Batch queue</p>
                    <p className="text-sm text-muted-foreground">
                      {files.length} file{files.length === 1 ? "" : "s"} selected
                    </p>
                  </div>
                  <div className="text-right text-sm text-muted-foreground">
                    <p>Total size</p>
                    <p className="font-medium text-foreground">
                      {formatBytes(totalSize)}
                    </p>
                  </div>
                </div>

                {files.length === 0 ? (
                  <div className="flex min-h-44 flex-col items-center justify-center gap-2 text-center">
                    <FileText className="size-7 text-muted-foreground" />
                    <p className="text-sm font-medium">No PDFs queued yet</p>
                    <p className="max-w-sm text-sm text-muted-foreground">
                      Add your files first, then choose the password and permission
                      preset on the right.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {files.map((file) => (
                      <div
                        key={`${file.name}-${file.lastModified}-${file.size}`}
                        className="flex items-center justify-between gap-4 rounded-2xl border bg-card px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{file.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {formatBytes(file.size)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="rounded-full"
                          onClick={() => removeFile(file)}
                          aria-label={`Remove ${file.name}`}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle>Protection settings</CardTitle>
                <CardDescription>
                  Use one password and one permission preset for the whole batch.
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
                    <p className="text-xs text-muted-foreground">
                      This password will be applied to every selected PDF.
                    </p>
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
                    <p className="text-xs text-muted-foreground">
                      Re-enter the same password to avoid a locked batch.
                    </p>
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
                          "flex cursor-pointer items-start gap-4 rounded-2xl border p-4 transition-all duration-200 ease-in-out",
                          permissionPreset === value
                            ? "border-primary bg-muted"
                            : "border-border bg-card hover:border-primary hover:bg-muted",
                        )}
                      >
                        <RadioGroupItem value={value} className="mt-1" />
                        <div className="space-y-1">
                          <p className="text-sm font-medium">{meta.label}</p>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {meta.description}
                          </p>
                        </div>
                      </label>
                    ))}
                  </RadioGroup>
                </div>

                <div className="rounded-2xl border bg-muted/40 p-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-full border bg-background p-2">
                      <Lock className="size-4 text-primary" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">Copying stays disabled</p>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        Every preset blocks content extraction. Only the print and
                        edit permissions change.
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
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>Processing progress</span>
                    <span>{progress}%</span>
                  </div>
                  <Progress value={progress} />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full md:w-auto"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Protecting PDFs..."
                    : "Protect PDFs and Download ZIP"}
                </Button>
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle>Batch behavior</CardTitle>
                <CardDescription>
                  A few simple rules keep the workflow predictable.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-2xl border bg-background p-4">
                  <h3 className="text-lg font-medium">One preset for all files</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    The selected permission mode applies to every PDF in the queue so
                    you can protect a batch quickly.
                  </p>
                </div>
                <div className="rounded-2xl border bg-background p-4">
                  <h3 className="text-lg font-medium">One ZIP download</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Protected PDFs are bundled into a single ZIP to avoid multiple
                    downloads, especially on mobile devices.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </form>
      </main>
    </div>
  );
}
