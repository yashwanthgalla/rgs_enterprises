import React, { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { queryClient, STALE_TIMES } from '../api/queryClient';
import { queryKeys } from '../api/queryKeys';
import {
  Search,
  Upload,
  Download,
  Trash2,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { FormField, Input, Select } from '../components/ui/Input';
import { useToast } from '../context/ToastContext';
import { documentApi, godownApi } from '../services/api';
import { DocumentItem, Godown } from '../types';

export const Documents: React.FC = () => {
  const { success, error } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');

  // Hub facilities reference list (30 min cache)
  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.compact(),
    queryFn: async () => {
      const gRes = await godownApi.getAllList().catch(() => godownApi.getAll(0, 100));
      return Array.isArray(gRes) ? gRes : (gRes as any)?.content || [];
    },
    staleTime: STALE_TIMES.LONG_LIVED,
  });
  const godowns: Godown[] = hubsQuery.data || [];

  // Documents list query with keepPreviousData
  const docsQuery = useQuery({
    queryKey: queryKeys.documents.list(),
    queryFn: async () => {
      const dRes = await documentApi.getAll({ size: 100 });
      return Array.isArray(dRes) ? dRes : (dRes as any)?.content || [];
    },
    staleTime: STALE_TIMES.STANDARD,
    placeholderData: keepPreviousData,
  });
  const docs: DocumentItem[] = docsQuery.data || [];
  const loading = docsQuery.isLoading && !docsQuery.data;

  // Upload Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [uploadData, setUploadData] = useState({
    title: '',
    documentType: 'LEASE_AGREEMENT',
    godownId: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [docToDelete, setDocToDelete] = useState<DocumentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !uploadData.title) {
      error('Please select a file and enter a title');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', uploadData.title);
      formData.append('documentType', uploadData.documentType);
      if (uploadData.godownId) {
        formData.append('godownId', uploadData.godownId);
      }

      await documentApi.upload(formData);
      success('Document securely uploaded to vault');
      setIsModalOpen(false);
      setFile(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.all });
    } catch (err: any) {
      error('Upload failed: ' + (err.message || 'Error'));
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmDeleteDoc = async () => {
    if (!docToDelete) return;
    setIsDeleting(true);
    try {
      await documentApi.delete(docToDelete.id);
      success(`Document "${docToDelete.title}" removed`);
      setDocToDelete(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.all });
    } catch (err: any) {
      error('Failed to delete document: ' + (err.message || 'Error'));
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredDocs = docs.filter((d) => {
    const matchesSearch =
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (d.godownName && d.godownName.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesType = typeFilter === 'ALL' || d.documentType === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text">
            Encrypted <span className="font-normal">Documents</span>
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            Store lease contracts, property tax receipts, NOCs, and municipal approvals
          </p>
        </div>

        <Button
          onClick={() => {
            setUploadData({
              title: '',
              documentType: 'LEASE_AGREEMENT',
              godownId: '',
            });
            setFile(null);
            setIsModalOpen(true);
          }}
          icon={<Upload className="w-4 h-4" aria-hidden="true" />}
        >
          Upload Document
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Input
            type="search"
            pill
            placeholder="Search by title, filename, or hub..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11"
          />
          <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        </div>

        <Select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="w-full sm:w-48"
        >
          <option value="ALL">All Categories</option>
          <option value="LEASE_AGREEMENT">Lease Agreement</option>
          <option value="TAX_RECEIPT">Tax Receipt</option>
          <option value="UTILITY_BILL">Utility Bill</option>
          <option value="INSURANCE">Insurance Policy</option>
          <option value="IDENTITY">KYC / Identity</option>
          <option value="OTHER">Other Documents</option>
        </Select>
      </div>

      {/* Documents Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] leading-[18px]">
            <thead>
              <tr className="bg-surface-sunken border-b border-border text-muted uppercase tracking-wider font-semibold text-[12px]">
                <th className="py-3 px-4">Document Title</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Associated Hub</th>
                <th className="py-3 px-4">Uploaded Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted">
                    Accessing document vault...
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted">
                    No documents uploaded yet.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.id} className="h-[52px] hover:bg-surface-raised transition-colors duration-150">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-pill bg-accent-soft text-accent flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-medium text-text">{doc.title}</p>
                          <p className="text-[11px] text-muted">{doc.fileName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant="accent" size="sm">
                        {doc.documentType}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-text">
                      {doc.godownId
                        ? `[${doc.godownCode || (godowns.find((g) => g.id === doc.godownId)?.code) || `Hub #${doc.godownId}`}] ${doc.godownName || (godowns.find((g) => g.id === doc.godownId)?.erpName) || ''}`
                        : 'Portfolio General'}
                    </td>
                    <td className="py-3.5 px-4 text-muted tabular-nums">
                      {doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-pill text-[12px] font-medium bg-surface-raised border border-border hover:bg-surface-sunken text-text transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </a>
                      <button
                        onClick={() => setDocToDelete(doc)}
                        className="w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors"
                        title="Delete file"
                        aria-label="Delete document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Upload Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Upload Legal Document"
        description="Attach a lease agreement, tax receipt, or inspection file."
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <FormField label="Document Title" required>
            <Input
              placeholder="e.g. Reliance Retail 3-Year Master Lease 2026"
              value={uploadData.title}
              onChange={(e) => setUploadData({ ...uploadData, title: e.target.value })}
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Document Type">
              <Select
                value={uploadData.documentType}
                onChange={(e) => setUploadData({ ...uploadData, documentType: e.target.value })}
              >
                <option value="LEASE_AGREEMENT">Lease Agreement</option>
                <option value="TAX_RECEIPT">Property Tax Receipt</option>
                <option value="UTILITY_BILL">Electricity / Water Bill</option>
                <option value="INSURANCE">Insurance Policy</option>
                <option value="IDENTITY">Tenant KYC / ID</option>
                <option value="OTHER">Other Document</option>
              </Select>
            </FormField>

            <FormField label="Hub Facility">
              <Select
                value={uploadData.godownId}
                onChange={(e) => setUploadData({ ...uploadData, godownId: e.target.value })}
              >
                <option value="">General (All Hubs)</option>
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>
                    [{g.code || `Hub #${g.id}`}] {g.erpName || g.name}{g.city ? ` - ${g.city}` : ''}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <FormField label="Choose File" required>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
              className="w-full text-[13px] text-muted file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-[13px] file:font-semibold file:bg-brand file:text-brand-contrast hover:file:bg-brand-hover cursor-pointer"
              required
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={uploading}>
              Upload Document
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Document Confirmation Modal */}
      <Modal
        isOpen={Boolean(docToDelete)}
        onClose={() => !isDeleting && setDocToDelete(null)}
        title="Delete Document"
        description="Confirm removal of file from vault"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-status-danger-bg border border-status-danger/25 flex items-start gap-3">
            <div className="p-2 rounded-md bg-surface text-status-danger shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-[14px] font-semibold text-text">
                Are you sure you want to delete this document?
              </p>
              <p className="text-[13px] text-muted leading-relaxed">
                You are about to remove <strong className="text-text">{docToDelete?.title}</strong> ({docToDelete?.documentType})
                {docToDelete?.godownName ? ` from ${docToDelete.godownName}` : ''}. This file will be permanently deleted.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDocToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteDoc}
              loading={isDeleting}
              icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
            >
              Delete Document
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

