import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  fetchInstitutionProfile,
  removeInstitutionLogo,
  uploadInstitutionLogo,
} from '@/features/institution/api';

interface InstitutionLogoUploaderProps {
  institutionId: string;
  institutionName?: string;
  compact?: boolean;
  onLogoChange?: (url: string | null) => void;
}

export function InstitutionLogoUploader({
  institutionId,
  institutionName,
  compact = false,
  onLogoChange,
}: InstitutionLogoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ['institution', institutionId, 'profile'],
    queryFn: () => fetchInstitutionProfile(institutionId),
    enabled: Boolean(institutionId),
  });

  const currentLogoUrl = profileQuery.data?.profile?.logo_url ?? null;

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadInstitutionLogo(institutionId, file),
    onSuccess: async (url) => {
      toast.success('Official institution logo uploaded and saved!');
      onLogoChange?.(url);
      await queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'profile'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeMutation = useMutation({
    mutationFn: () => removeInstitutionLogo(institutionId),
    onSuccess: async () => {
      toast.success('Institution logo removed');
      onLogoChange?.(null);
      await queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'profile'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadMutation.mutate(file);
    e.target.value = '';
  };

  return (
    <div
      className={
        compact
          ? 'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'
          : 'flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface-page p-4 sm:flex-row sm:items-center sm:justify-between'
      }
    >
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-white p-1.5 shadow-sm">
          {currentLogoUrl ? (
            <img
              src={currentLogoUrl}
              alt={`${institutionName ?? 'Institution'} Logo`}
              className="h-full w-full object-contain"
            />
          ) : (
            <Building2 className="h-7 w-7 text-ink-muted" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-ink-primary">
            Official Institution Logo
          </p>
          <p className="text-xs text-ink-secondary">
            Appears on official PDF election reports, voter ballots, and certificates for clear
            transparency. PNG, JPG, WebP, or SVG (max 5 MB).
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="hidden"
          onChange={handleFileChange}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploadMutation.isPending}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          {uploadMutation.isPending
            ? 'Uploading...'
            : currentLogoUrl
              ? 'Change Logo'
              : 'Upload Logo'}
        </Button>
        {currentLogoUrl ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={removeMutation.isPending}
            onClick={() => removeMutation.mutate()}
            className="text-status-error hover:bg-red-50 hover:text-status-error"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove
          </Button>
        ) : null}
      </div>
    </div>
  );
}
