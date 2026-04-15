import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import archiver from "archiver";
import { NextResponse } from "next/server";
import { getRestrictionsForPreset, isPermissionPreset } from "@/lib/pdf-permissions";
import { createOwnerPassword, protectPdfWithQpdf } from "@/lib/qpdf";
import { slugifyFilename } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILES = 20;
const MAX_FILE_SIZE = 25 * 1024 * 1024;

function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

async function createZipBuffer(entries: { filePath: string; name: string }[]) {
  const chunks: Uint8Array[] = [];
  const archive = archiver("zip", { zlib: { level: 9 } });

  return new Promise<Buffer>((resolve, reject) => {
    archive.on("data", (chunk: Uint8Array) => {
      chunks.push(chunk);
    });
    archive.on("warning", reject);
    archive.on("error", reject);
    archive.on("end", () => {
      resolve(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))));
    });

    for (const entry of entries) {
      archive.file(entry.filePath, { name: entry.name });
    }

    void archive.finalize();
  });
}

export async function POST(request: Request) {
  const workDir = path.join(tmpdir(), `passwordpdf-${Date.now()}`);

  try {
    const formData = await request.formData();
    const password = String(formData.get("password") ?? "").trim();
    const permissionPresetValue = String(formData.get("permissionPreset") ?? "");
    const files = formData
      .getAll("files")
      .filter((value): value is File => value instanceof File);

    if (!password) {
      return jsonError(400, "A password is required.");
    }

    if (!isPermissionPreset(permissionPresetValue)) {
      return jsonError(400, "Choose a valid permission preset.");
    }

    if (files.length === 0) {
      return jsonError(400, "At least one PDF is required.");
    }

    if (files.length > MAX_FILES) {
      return jsonError(400, `You can protect up to ${MAX_FILES} PDFs per batch.`);
    }

    await mkdir(workDir, { recursive: true });

    const ownerPassword = createOwnerPassword();
    const restrictions = getRestrictionsForPreset(permissionPresetValue);
    const outputs: { filePath: string; name: string }[] = [];

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];

      if (
        file.size === 0 ||
        file.size > MAX_FILE_SIZE ||
        !file.name.toLowerCase().endsWith(".pdf")
      ) {
        return jsonError(
          400,
          `Invalid PDF in the batch: ${file.name}. Ensure each file is a non-empty PDF under 25 MB.`,
        );
      }

      const bytes = Buffer.from(await file.arrayBuffer());
      const inputPath = path.join(workDir, `input-${index}.pdf`);
      const outputPath = path.join(workDir, `output-${index}.pdf`);
      await writeFile(inputPath, bytes);

      await protectPdfWithQpdf({
        input: inputPath,
        keyLength: 256,
        output: outputPath,
        password: {
          owner: ownerPassword,
          user: password,
        },
        restrictions,
      });

      outputs.push({
        filePath: outputPath,
        name: slugifyFilename(file.name).replace(/\.pdf$/i, "-protected.pdf"),
      });
    }

    const zipBuffer = await createZipBuffer(outputs);

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Disposition": 'attachment; filename="protected-pdfs.zip"',
        "Content-Length": String(zipBuffer.byteLength),
        "Content-Type": "application/zip",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to protect the selected PDFs.";

    return jsonError(500, message);
  } finally {
    await rm(workDir, { force: true, recursive: true }).catch(() => undefined);
  }
}
