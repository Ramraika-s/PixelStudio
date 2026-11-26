"use client";

import { useCallback } from 'react';
import { useDropzone, type Accept } from 'react-dropzone';
import { cn } from '@/lib/utils';
import { UploadCloud } from 'lucide-react';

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

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      onFilesAccepted(acceptedFiles);
    },
    [onFilesAccepted]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    multiple,
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "border-2 border-dashed border-muted-foreground/50 rounded-lg p-12 text-center cursor-pointer transition-colors duration-300",
        "hover:border-primary hover:bg-accent",
        isDragActive && "border-primary bg-accent",
        className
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
            <p className="font-semibold text-lg text-foreground">Drag & drop files here</p>
            <p className="text-sm">or click to select files</p>
          </div>
        )}
      </div>
    </div>
  );
}
