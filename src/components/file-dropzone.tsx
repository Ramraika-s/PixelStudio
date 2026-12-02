"use client";

import { useCallback, useState } from 'react';
import { useDropzone, type Accept, type FileRejection } from 'react-dropzone';
import { cn } from '@/lib/utils';
import { TriangleAlert, UploadCloud } from 'lucide-react';

interface FileDropzoneProps {
  onFilesAccepted: (files: File[]) => void;
  accept?: Accept;
  multiple?: boolean;
  className?: string;
}

export function FileDropzone({
  onFilesAccepted,
  accept,
  multiple = false,
  className,
}: FileDropzoneProps) {
  const [rejectionMessage, setRejectionMessage] = useState<string | null>(null);

  const onDrop = useCallback(
    (acceptedFiles: File[], fileRejections: FileRejection[]) => {
      if (fileRejections.length > 0) {
        const summary = fileRejections
          .slice(0, 3)
          .map((rejection) => {
            const reason = rejection.errors[0]?.message || 'Unsupported file';
            return `${rejection.file.name}: ${reason}`;
          })
          .join(' • ');
        const extra =
          fileRejections.length > 3 ? ` (+${fileRejections.length - 3} more)` : '';
        setRejectionMessage(`${summary}${extra}`);
      } else {
        setRejectionMessage(null);
      }

      if (acceptedFiles.length > 0) {
        onFilesAccepted(acceptedFiles);
      }
    },
    [onFilesAccepted]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    multiple,
  });

  return (
    <div className={cn('space-y-3', className)}>
      <div
        {...getRootProps()}
        className={cn(
          "border-2 border-dashed border-muted-foreground/50 rounded-lg p-12 text-center cursor-pointer transition-colors duration-300",
          "hover:border-primary hover:bg-accent",
          isDragActive && "border-primary bg-accent"
        )}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center justify-center gap-4 text-muted-foreground">
          <UploadCloud
            className={cn(
              "w-16 h-16 transition-colors",
              isDragActive && "text-primary"
            )}
          />
          {isDragActive ? (
            <p className="font-semibold text-primary">Drop the files here ...</p>
          ) : (
            <div>
              <p className="font-semibold text-lg text-foreground">Drag &amp; drop files here</p>
              <p className="text-sm">or click to select files</p>
            </div>
          )}
        </div>
      </div>

      {rejectionMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <TriangleAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{rejectionMessage}</span>
        </div>
      )}
    </div>
  );
}
