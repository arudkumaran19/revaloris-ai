import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ChevronDown,
  Download,
  FileSearch,
  FileText,
  Pencil,
  Plus,
  Search,
  UploadCloud,
} from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { StepProgress } from '../../components/EnterprisePrimitives'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { MaterialImage } from '../../components/ui/MaterialImage'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusBanner } from '../../components/ui/StatusBanner'
import { TabBar } from '../../components/ui/TabBar'
import { useToast } from '../../components/ui/toastStore'
import type {
  AttributeUnit,
  AvailabilityFrequency,
  EvidenceType,
  MaterialAttributeCreatePayload,
  MaterialExtractionDraft,
  MaterialRecord,
  QuantityUnit,
} from '../../lib/types'
import { useAuth } from '../auth/authContextStore'
import { fetchMaterialCategories } from '../businesses/businessApi'
import {
  createMaterialPassport,
  extractMaterialDraft,
  fetchEvidenceDownloadUrl,
  fetchMaterials,
  publishMaterialPassport,
  updateMaterialPassport,
  uploadMaterialEvidence,
} from './materialsApi'

type MaterialsTab = 'catalog' | 'mine' | 'create'

const UNITS: QuantityUnit[] = ['KG', 'TONNE', 'LITER', 'CUBIC_METER', 'UNIT']
const EVIDENCE_TYPES: EvidenceType[] = [
  'LAB_CERTIFICATE',
  'PROCESS_PHOTO',
  'SAFETY_DATA_INFO',
  'BUSINESS_REGISTRATION',
  'OTHER',
]
const FREQUENCIES: AvailabilityFrequency[] = [
  'ONE_OFF',
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'SEASONAL',
  'CONTINUOUS',
]

const DEMO_PRESETS = [
  {
    label: 'Rice husk (Kurunegala)',
    text: 'We produce 800 kg of clean dry rice husk every week from rice milling, roughly 11% moisture, stored in covered sheds.',
  },
  {
    label: 'Pineapple peels (Gampaha)',
    text: 'Weekly output of 450 kg fresh pineapple peels from fruit canning line, food-processing by-product stored cold.',
  },
  {
    label: 'Sawdust (Moratuwa)',
    text: 'Dry untreated hardwood sawdust, 2 tonnes monthly from carpentry mill, particle size under 4 mm.',
  },
]

export function MaterialsPage() {
  const { accessToken, profile } = useAuth()
  const { pushToast } = useToast()
  const queryClient = useQueryClient()

  const isSupplier =
    profile?.memberships.some((m) => m.role === 'SUPPLIER' && m.status === 'ACTIVE') ?? false

  const [activeTab, setActiveTab] = useState<MaterialsTab>(isSupplier ? 'mine' : 'catalog')
  const [filterCategory, setFilterCategory] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})

  const [aiDescription, setAiDescription] = useState('')
  const [aiContext, setAiContext] = useState('')
  const [aiDraft, setAiDraft] = useState<MaterialExtractionDraft | null>(null)

  const [materialName, setMaterialName] = useState('')
  const [categoryCode, setCategoryCode] = useState('AGRICULTURAL_BYPRODUCT')
  const [sourceProcess, setSourceProcess] = useState('')
  const [description, setDescription] = useState('')
  const [quantity, setQuantity] = useState('500')
  const [unit, setUnit] = useState<QuantityUnit>('KG')
  const [frequency, setFrequency] = useState<AvailabilityFrequency>('WEEKLY')
  const [location, setLocation] = useState('')
  const [district, setDistrict] = useState('')
  const [storageConditions, setStorageConditions] = useState('')
  const [contaminationNotes, setContaminationNotes] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [currency, setCurrency] = useState('LKR')
  const [moisturePercent, setMoisturePercent] = useState('')
  const [createdBanner, setCreatedBanner] = useState<string | null>(null)
  const [uploadPassportId, setUploadPassportId] = useState<string | null>(null)
  const [evidenceType, setEvidenceType] = useState<EvidenceType>('LAB_CERTIFICATE')
  const [evidenceIssuer, setEvidenceIssuer] = useState('')
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null)
  const [evidenceBanner, setEvidenceBanner] = useState<string | null>(null)
  const [pendingPublishId, setPendingPublishId] = useState<string | null>(null)
  const [editingPassportId, setEditingPassportId] = useState<string | null>(null)
  const [editMaterialName, setEditMaterialName] = useState('')
  const [editQuantity, setEditQuantity] = useState('')
  const [editUnitPrice, setEditUnitPrice] = useState('')
  const [editStorage, setEditStorage] = useState('')
  const [editContamination, setEditContamination] = useState('')
  const [editDescription, setEditDescription] = useState('')

  const scopeMine = activeTab === 'mine'

  const categoriesQuery = useQuery({
    queryKey: ['categories', accessToken],
    queryFn: () => fetchMaterialCategories(accessToken!),
    enabled: Boolean(accessToken),
  })

  const materialsQuery = useQuery({
    queryKey: ['materials', accessToken, scopeMine, filterCategory, searchQuery],
    queryFn: () =>
      fetchMaterials(accessToken!, {
        mine: scopeMine,
        category_code: filterCategory || undefined,
        q: searchQuery.trim() || undefined,
      }),
    enabled: Boolean(accessToken) && activeTab !== 'create',
  })

  const extractMutation = useMutation({
    mutationFn: () =>
      extractMaterialDraft(accessToken!, {
        description: aiDescription.trim(),
        context: aiContext.trim() || null,
      }),
    onSuccess: (draft) => {
      setAiDraft(draft)
      pushToast({
        tone: 'info',
        title: 'AI draft ready for review',
        description: 'Confirm extracted fields before saving as a supplier draft.',
      })
    },
  })

  const createMutation = useMutation({
    mutationFn: () => {
      const attributes: MaterialAttributeCreatePayload[] = []
      if (moisturePercent.trim()) {
        attributes.push({
          name: 'moisture_content',
          numeric_value: Number(moisturePercent),
          unit: 'PERCENT' as AttributeUnit,
          source_type: 'SUPPLIER_DECLARED',
        })
      }
      const parsedPrice = unitPrice.trim() ? Number(unitPrice) : null
      return createMaterialPassport(accessToken!, {
        material_name: materialName.trim(),
        category_code: categoryCode,
        source_process: sourceProcess.trim(),
        description: description.trim(),
        quantity: Number(quantity),
        unit,
        availability_frequency: frequency,
        location: location.trim(),
        district: district.trim(),
        storage_conditions: storageConditions.trim() || null,
        contamination_notes: contaminationNotes.trim() || null,
        unit_price: parsedPrice,
        price_currency: parsedPrice !== null ? currency.trim().toUpperCase() : null,
        attributes,
      })
    },
    onSuccess: async (res) => {
      const msg = `Saved material draft ${res.passport_id} (${res.listing_status}).`
      setCreatedBanner(msg)
      pushToast({ tone: 'success', title: 'Material passport saved', description: msg })
      setMaterialName('')
      setSourceProcess('')
      setDescription('')
      setMoisturePercent('')
      setAiDraft(null)
      await queryClient.invalidateQueries({ queryKey: ['materials'] })
      setActiveTab('mine')
    },
  })

  const publishMutation = useMutation({
    mutationFn: (passportId: string) => publishMaterialPassport(accessToken!, passportId),
    onSuccess: async () => {
      setPendingPublishId(null)
      pushToast({
        tone: 'success',
        title: 'Listing published',
        description: 'Passport is now discoverable in buyer matching.',
      })
      await queryClient.invalidateQueries({ queryKey: ['materials'] })
    },
    onError: () => {
      setPendingPublishId(null)
    },
  })

  const editMutation = useMutation({
    mutationFn: (passportId: string) => {
      const parsedPrice = editUnitPrice.trim() ? Number(editUnitPrice) : null
      return updateMaterialPassport(accessToken!, passportId, {
        material_name: editMaterialName.trim(),
        quantity: Number(editQuantity),
        unit_price: parsedPrice,
        storage_conditions: editStorage.trim() || null,
        contamination_notes: editContamination.trim() || null,
        description: editDescription.trim(),
      })
    },
    onSuccess: async (updated) => {
      setEditingPassportId(null)
      pushToast({
        tone: 'success',
        title: 'Material passport updated',
        description: `Saved updates to ${updated.material_name}.`,
      })
      await queryClient.invalidateQueries({ queryKey: ['materials'] })
    },
  })

  function startEditingPassport(item: MaterialRecord) {
    if (editingPassportId === item.passport_id) {
      setEditingPassportId(null)
      return
    }
    setEditingPassportId(item.passport_id)
    setEditMaterialName(item.material_name)
    setEditQuantity(String(item.quantity))
    setEditUnitPrice(item.unit_price !== null ? String(item.unit_price) : '')
    setEditStorage(item.storage_conditions ?? '')
    setEditContamination(item.contamination_notes ?? '')
    setEditDescription(item.description)
  }

  function applyAiDraftToForm(draft: MaterialExtractionDraft) {
    setMaterialName(draft.material_name)
    if (draft.category_code) setCategoryCode(draft.category_code)
    if (draft.source_process) setSourceProcess(draft.source_process)
    if (draft.quantity !== null) setQuantity(String(draft.quantity))
    if (draft.unit) setUnit(draft.unit)
    if (draft.availability_frequency) setFrequency(draft.availability_frequency)
    setDescription(aiDescription.trim())
    const moistureAttr = draft.attributes.find(
      (a) => a.name.toLowerCase().includes('moisture') && a.numeric_value !== null,
    )
    if (moistureAttr && moistureAttr.numeric_value !== null) {
      setMoisturePercent(String(moistureAttr.numeric_value))
    }
    pushToast({ tone: 'info', title: 'Draft copied to passport form' })
  }

  function handleExtractSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    extractMutation.mutate()
  }

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreatedBanner(null)
    createMutation.mutate()
  }

  const evidenceUploadMutation = useMutation({
    mutationFn: ({ passportId }: { passportId: string }) =>
      uploadMaterialEvidence(accessToken!, passportId, {
        file: evidenceFile!,
        evidence_type: evidenceType,
        issuer: evidenceIssuer,
      }),
    onSuccess: (res) => {
      const msg = `Attached ${res.evidence_type} (${Math.max(1, Math.round(res.file_size_bytes / 1024))} KB) to private storage.`
      setEvidenceBanner(msg)
      pushToast({ tone: 'success', title: 'Evidence uploaded', description: msg })
      setUploadPassportId(null)
      setEvidenceFile(null)
      setEvidenceIssuer('')
      void queryClient.invalidateQueries({ queryKey: ['materials'] })
    },
  })

  const downloadMutation = useMutation({
    mutationFn: (evidenceId: string) => fetchEvidenceDownloadUrl(accessToken!, evidenceId),
    onSuccess: (res) => {
      const anchor = document.createElement('a')
      anchor.href = res.download_url
      anchor.target = '_blank'
      anchor.rel = 'noopener noreferrer'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      pushToast({
        tone: 'info',
        title: 'Signed download link opened',
        description: `Short-lived link expires in ${res.expires_in_seconds} seconds.`,
      })
    },
  })

  function handleEvidenceUploadSubmit(event: FormEvent<HTMLFormElement>, passportId: string) {
    event.preventDefault()
    if (!evidenceFile) return
    setEvidenceBanner(null)
    evidenceUploadMutation.mutate({ passportId })
  }

  function toggleCardDetails(passportId: string) {
    setExpandedIds((prev) => ({ ...prev, [passportId]: !prev[passportId] }))
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Materials & AI Drafts' }]}
        title="Material marketplace &amp; passports"
        description="Browse published feedstocks, manage supplier drafts, and attach laboratory evidence."
        actions={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setActiveTab('create')}
          >
            New material draft
          </Button>
        }
      />

      {/* Focused View Tabs */}
      <TabBar
        ariaLabel="Material workspace views"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'catalog', label: 'Published catalog' },
          { id: 'mine', label: 'My organisation listings' },
          { id: 'create', label: 'AI draft & create passport' },
        ]}
      />

      {createdBanner && activeTab !== 'create' && (
        <div className="rv-panel-reveal">
          <StatusBanner tone="success">{createdBanner}</StatusBanner>
        </div>
      )}

      {activeTab === 'create' ? (
        <div className="rv-panel-reveal space-y-6">
          {/* AI-Assisted Draft Extractor */}
          <section aria-labelledby="ai-extract-heading" className="rv-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ede8df] pb-4">
              <div>
                <h2
                  id="ai-extract-heading"
                  className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]"
                >
                  AI-assisted draft extractor
                </h2>
                <p className="mt-0.5 text-xs text-[#696f68]">
                  Parses unstructured supplier notes into a reviewable draft without certifying claims.
                </p>
              </div>
              <TrustBadge variant="AI_EXTRACTED" />
            </div>

            <StepProgress
              steps={[
                {
                  label: 'Describe by-product stream',
                  state: aiDraft || createdBanner ? 'done' : 'active',
                },
                {
                  label: 'Review & confirm draft',
                  state: createdBanner ? 'done' : aiDraft ? 'active' : 'pending',
                },
                {
                  label: 'Save passport & attach evidence',
                  state: createdBanner ? 'done' : 'pending',
                },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#696f68]">Examples:</span>
              {DEMO_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setAiDescription(preset.text)}
                  className="rounded-[4px] border border-[#cbc3b5] bg-[#f4f0e8] px-3 py-1.5 text-xs font-medium text-[#151916] transition-colors hover:border-[#151916] hover:bg-white cursor-pointer"
                >
                  Preset: {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleExtractSubmit} className="space-y-3">
              <div>
                <label htmlFor="ai-desc" className="block text-xs font-medium text-[#151916]">
                  Supplier material description
                </label>
                <textarea
                  id="ai-desc"
                  rows={3}
                  required
                  minLength={5}
                  value={aiDescription}
                  onChange={(e) => setAiDescription(e.target.value)}
                  placeholder="Describe by-product quantity, frequency, origin process, and observed properties…"
                  className="rv-input mt-1 min-h-[84px]"
                />
              </div>
              <div>
                <label htmlFor="ai-ctx" className="block text-xs font-medium text-[#151916]">
                  Additional storage or process notes (optional)
                </label>
                <input
                  id="ai-ctx"
                  type="text"
                  value={aiContext}
                  onChange={(e) => setAiContext(e.target.value)}
                  placeholder="Covered dry shed storage in Kurunegala…"
                  className="rv-input mt-1"
                />
              </div>

              {extractMutation.isError && <ErrorAlert error={extractMutation.error} />}

              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  leftIcon={<FileSearch className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
                  isLoading={extractMutation.isPending}
                  loadingText="Extracting draft…"
                >
                  Generate AI draft
                </Button>
              </div>
            </form>

            {aiDraft && (
              <div className="rv-panel-reveal rounded-[6px] border border-[#e7cca1] bg-[#faf3e6] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <TrustBadge variant="AI_EXTRACTED" />
                    <span className="text-xs font-medium text-[#8c5412]">
                      Requires human review and confirmation before saving
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => applyAiDraftToForm(aiDraft)}
                  >
                    Apply draft to passport form
                  </Button>
                </div>
                <div className="grid gap-2 text-xs text-[#151916] sm:grid-cols-3">
                  <div>
                    <span className="font-semibold">Material:</span> {aiDraft.material_name}
                  </div>
                  <div>
                    <span className="font-semibold">Category:</span>{' '}
                    {aiDraft.category_code ?? 'Unclassified (review required)'}
                  </div>
                  <div>
                    <span className="font-semibold">Quantity:</span>{' '}
                    {aiDraft.quantity !== null
                      ? `${aiDraft.quantity} ${aiDraft.unit ?? ''}`
                      : 'Not stated'}
                  </div>
                </div>
                {aiDraft.missing_fields.length > 0 && (
                  <p className="text-xs text-[#8c5412]">
                    <span className="font-semibold">Missing fields to fill manually:</span>{' '}
                    {aiDraft.missing_fields.join(', ')}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Create Material Passport Draft */}
          <section aria-labelledby="create-passport-heading" className="rv-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ede8df] pb-4">
              <h2
                id="create-passport-heading"
                className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]"
              >
                Confirm &amp; create material passport draft
              </h2>
              <TrustBadge variant="SUPPLIER_DECLARED" />
            </div>

            {createMutation.isError && <ErrorAlert error={createMutation.error} />}

            <form onSubmit={handleCreateSubmit} className="space-y-6">
              <fieldset className="space-y-4">
                <legend className="text-xs font-semibold text-[#151916]">
                  1. Material identification &amp; recurring supply
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="mat-name" className="block text-xs font-medium text-[#151916]">
                      Material name
                    </label>
                    <input
                      id="mat-name"
                      type="text"
                      required
                      minLength={2}
                      value={materialName}
                      onChange={(e) => setMaterialName(e.target.value)}
                      placeholder="Rice Husk…"
                      className="rv-input mt-1"
                    />
                  </div>

                  <div>
                    <label htmlFor="mat-cat" className="block text-xs font-medium text-[#151916]">
                      Material category
                    </label>
                    <select
                      id="mat-cat"
                      value={categoryCode}
                      onChange={(e) => setCategoryCode(e.target.value)}
                      className="rv-input mt-1"
                    >
                      {(categoriesQuery.data?.categories ?? []).length > 0 ? (
                        categoriesQuery.data!.categories.map((cat) => (
                          <option key={cat.code} value={cat.code}>
                            {cat.label} ({cat.code})
                          </option>
                        ))
                      ) : (
                        <option value="AGRICULTURAL_BYPRODUCT">AGRICULTURAL_BYPRODUCT</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="mat-proc" className="block text-xs font-medium text-[#151916]">
                      Source process
                    </label>
                    <input
                      id="mat-proc"
                      type="text"
                      required
                      minLength={2}
                      value={sourceProcess}
                      onChange={(e) => setSourceProcess(e.target.value)}
                      placeholder="Rice milling…"
                      className="rv-input mt-1"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="mat-qty" className="block text-xs font-medium text-[#151916]">
                        Quantity
                      </label>
                      <input
                        id="mat-qty"
                        type="number"
                        required
                        min="0.01"
                        step="any"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        className="rv-input mt-1 tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="mat-unit" className="block text-xs font-medium text-[#151916]">
                        Unit
                      </label>
                      <select
                        id="mat-unit"
                        value={unit}
                        onChange={(e) => setUnit(e.target.value as QuantityUnit)}
                        className="rv-input mt-1"
                      >
                        {UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="mat-freq" className="block text-xs font-medium text-[#151916]">
                        Frequency
                      </label>
                      <select
                        id="mat-freq"
                        value={frequency}
                        onChange={(e) => setFrequency(e.target.value as AvailabilityFrequency)}
                        className="rv-input mt-1"
                      >
                        {FREQUENCIES.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </fieldset>

              <fieldset className="space-y-4 border-t border-[#ede8df] pt-5">
                <legend className="text-xs font-semibold text-[#151916]">
                  2. Facility origin &amp; commercial terms
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="mat-loc" className="block text-xs font-medium text-[#151916]">
                      Facility location
                    </label>
                    <input
                      id="mat-loc"
                      type="text"
                      required
                      minLength={2}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Kurunegala Industrial Zone…"
                      className="rv-input mt-1"
                    />
                  </div>

                  <div>
                    <label htmlFor="mat-district" className="block text-xs font-medium text-[#151916]">
                      District
                    </label>
                    <input
                      id="mat-district"
                      type="text"
                      required
                      minLength={2}
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="Kurunegala…"
                      className="rv-input mt-1"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:col-span-2">
                    <div>
                      <label htmlFor="mat-price" className="block text-xs font-medium text-[#151916]">
                        Unit price (optional)
                      </label>
                      <input
                        id="mat-price"
                        type="number"
                        min="0"
                        step="any"
                        value={unitPrice}
                        onChange={(e) => setUnitPrice(e.target.value)}
                        placeholder="12.50"
                        className="rv-input mt-1 tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="mat-curr" className="block text-xs font-medium text-[#151916]">
                        Currency (3-letter)
                      </label>
                      <input
                        id="mat-curr"
                        type="text"
                        maxLength={3}
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                        className="rv-input mt-1 uppercase"
                      />
                    </div>
                  </div>
                </div>
              </fieldset>

              <fieldset className="space-y-4 border-t border-[#ede8df] pt-5">
                <legend className="text-xs font-semibold text-[#151916]">
                  3. Declared properties &amp; handling notes
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="mat-moisture" className="block text-xs font-medium text-[#151916]">
                      Moisture content % (supplier declared, optional)
                    </label>
                    <input
                      id="mat-moisture"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={moisturePercent}
                      onChange={(e) => setMoisturePercent(e.target.value)}
                      placeholder="11.5"
                      className="rv-input mt-1 tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="mat-storage" className="block text-xs font-medium text-[#151916]">
                      Storage conditions (optional)
                    </label>
                    <input
                      id="mat-storage"
                      type="text"
                      value={storageConditions}
                      onChange={(e) => setStorageConditions(e.target.value)}
                      placeholder="Covered dry shed…"
                      className="rv-input mt-1"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="mat-contam" className="block text-xs font-medium text-[#151916]">
                      Contamination notes (optional)
                    </label>
                    <input
                      id="mat-contam"
                      type="text"
                      value={contaminationNotes}
                      onChange={(e) => setContaminationNotes(e.target.value)}
                      placeholder="Free from plastic or chemical binders…"
                      className="rv-input mt-1"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="mat-desc" className="block text-xs font-medium text-[#151916]">
                      Detailed description
                    </label>
                    <textarea
                      id="mat-desc"
                      rows={2}
                      required
                      minLength={10}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Detailed description of material characteristics, moisture, and generation stream…"
                      className="rv-input mt-1 min-h-[72px]"
                    />
                  </div>
                </div>
              </fieldset>

              <div className="flex justify-end gap-2 border-t border-[#ede8df] pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setActiveTab(isSupplier ? 'mine' : 'catalog')}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={createMutation.isPending}
                  loadingText="Saving draft…"
                >
                  Save passport draft
                </Button>
              </div>
            </form>
          </section>
        </div>
      ) : (
        <section aria-labelledby="listings-heading" className="rv-panel-reveal space-y-4">
          <div className="flex flex-col gap-3 border-b border-[#e2dcd1] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <h2
              id="listings-heading"
              className="font-display text-lg font-semibold tracking-[-0.02em] text-[#151916]"
            >
              {scopeMine ? 'Organisation material drafts & active listings' : 'Published catalog'}
            </h2>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <label htmlFor="mat-search" className="sr-only">
                  Search materials
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#696f68]"
                  aria-hidden="true"
                />
                <input
                  id="mat-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter name or process…"
                  className="rv-input min-h-9 pl-8 sm:text-xs sm:w-52"
                />
              </div>
              <label htmlFor="mat-filter-cat" className="sr-only">
                Filter by category
              </label>
              <select
                id="mat-filter-cat"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="rv-input min-h-9 sm:text-xs sm:w-48"
              >
                <option value="">All categories</option>
                {(categoriesQuery.data?.categories ?? []).map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {publishMutation.isError && <ErrorAlert error={publishMutation.error} />}
          {materialsQuery.isLoading && (
            <LoadingState variant="cards" label="Loading material passports…" />
          )}
          {materialsQuery.isError && (
            <ErrorAlert
              error={materialsQuery.error}
              onRetry={() => void materialsQuery.refetch()}
            />
          )}

          {materialsQuery.data && materialsQuery.data.items.length === 0 && (
            <EmptyState
              title="No material passports found"
              description={
                scopeMine
                  ? 'Save a new material draft to start documenting and verifying your organisation feed.'
                  : 'No published listings match the selected category or search query.'
              }
              action={
                scopeMine && (
                  <Button variant="primary" size="sm" onClick={() => setActiveTab('create')}>
                    Create material draft
                  </Button>
                )
              }
            />
          )}

          {materialsQuery.data && materialsQuery.data.items.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2">
              {materialsQuery.data.items.map((item) => {
                const isExpanded = Boolean(expandedIds[item.passport_id])
                return (
                  <article
                    key={item.passport_id}
                    className="group rv-card rv-interactive-card overflow-hidden flex flex-col"
                  >
                    <MaterialImage
                      title={item.material_name}
                      categoryCode={item.category_code}
                      aspectClass="aspect-[16/8]"
                    />
                    <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-semibold tracking-[-0.015em] text-[#151916]">
                              {item.material_name}
                            </h3>
                            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#696f68]">
                              <span className="font-mono text-[11px]">{item.category_code}</span>
                              <span>·</span>
                              <span>{item.district}</span>
                              <span>·</span>
                              <span className="font-medium text-[#151916]">
                                {item.listing_status}
                              </span>
                            </p>
                          </div>
                          <TrustBadge
                            variant={
                              item.verification_status === 'LAB_VERIFIED'
                                ? 'LAB_VERIFIED'
                                : item.verification_status === 'EVIDENCE_ATTACHED'
                                  ? 'EVIDENCE_ATTACHED'
                                  : 'SUPPLIER_DECLARED'
                            }
                          />
                        </div>

                        <p className="line-clamp-2 text-sm leading-relaxed text-[#454b46]">
                          {item.description}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-[#ede8df] pt-3 text-xs">
                          <div>
                            <span className="text-[#696f68]">Supply:</span>{' '}
                            <span className="font-semibold text-[#151916] tabular-nums">
                              {item.quantity} {item.unit} ({item.availability_frequency})
                            </span>
                          </div>
                          <div>
                            <span className="text-[#696f68]">Price:</span>{' '}
                            <span className="font-semibold text-[#151916] tabular-nums">
                              {item.unit_price !== null
                                ? `${item.unit_price} ${item.price_currency ?? ''}`
                                : 'On enquiry'}
                            </span>
                          </div>
                        </div>

                        {item.attributes.length > 0 && (
                          <div className="space-y-1.5 border-t border-[#ede8df] pt-3">
                            <p className="text-xs font-medium text-[#696f68]">
                              Measured &amp; declared attributes
                            </p>
                            <div className="divide-y divide-[#ede8df]">
                              {item.attributes.map((attr) => (
                                <div
                                  key={attr.attribute_id}
                                  className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-xs first:pt-0 last:pb-0"
                                >
                                  <span className="font-medium text-[#151916] tabular-nums">
                                    {attr.name}: {attr.numeric_value ?? attr.text_value}{' '}
                                    {attr.unit ?? ''}
                                  </span>
                                  <TrustBadge
                                    variant={
                                      attr.verification_status === 'LAB_VERIFIED'
                                        ? 'LAB_VERIFIED'
                                        : attr.source_type === 'AI_EXTRACTED'
                                          ? 'AI_EXTRACTED'
                                          : 'SUPPLIER_DECLARED'
                                    }
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {isExpanded && (
                          <dl className="rv-panel-reveal grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-[#ede8df] pt-3 text-xs">
                            <div>
                              <dt className="text-[#696f68]">Origin process</dt>
                              <dd className="font-medium text-[#151916]">{item.source_process}</dd>
                            </div>
                            <div>
                              <dt className="text-[#696f68]">Facility location</dt>
                              <dd className="font-medium text-[#151916]">{item.location}</dd>
                            </div>
                            {item.storage_conditions && (
                              <div>
                                <dt className="text-[#696f68]">Storage</dt>
                                <dd className="font-medium text-[#151916]">
                                  {item.storage_conditions}
                                </dd>
                              </div>
                            )}
                            {item.contamination_notes && (
                              <div>
                                <dt className="text-[#696f68]">Contamination notes</dt>
                                <dd className="font-medium text-[#151916]">
                                  {item.contamination_notes}
                                </dd>
                              </div>
                            )}
                          </dl>
                        )}

                        <div className="space-y-2 border-t border-[#ede8df] pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[#151916]">
                              Private Evidence Files ({item.evidence.length})
                            </p>
                            {scopeMine &&
                              item.listing_status !== 'SUSPENDED' &&
                              item.listing_status !== 'ARCHIVED' && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  leftIcon={<FileText className="h-3.5 w-3.5" aria-hidden="true" />}
                                  onClick={() => {
                                    setEvidenceBanner(null)
                                    setEvidenceFile(null)
                                    setUploadPassportId(
                                      uploadPassportId === item.passport_id
                                        ? null
                                        : item.passport_id,
                                    )
                                  }}
                                >
                                  {uploadPassportId === item.passport_id
                                    ? 'Close upload'
                                    : 'Attach evidence'}
                                </Button>
                              )}
                          </div>

                          {evidenceBanner && uploadPassportId === null && (
                            <StatusBanner tone="success">{evidenceBanner}</StatusBanner>
                          )}

                          {downloadMutation.isError && (
                            <ErrorAlert error={downloadMutation.error} />
                          )}

                          {item.evidence.length > 0 && (
                            <div className="divide-y divide-[#ede8df] border-t border-[#ede8df]">
                              {item.evidence.map((ev) => (
                                <div
                                  key={ev.evidence_id}
                                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs last:pb-0"
                                >
                                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                                    <TrustBadge variant="EVIDENCE_ATTACHED" />
                                    <span className="font-medium text-[#151916]">
                                      {ev.evidence_type}
                                    </span>
                                    <span className="text-[#696f68] tabular-nums">
                                      {ev.mime_type} ·{' '}
                                      {Math.max(1, Math.round(ev.file_size_bytes / 1024))} KB
                                      {ev.issuer ? ` · ${ev.issuer}` : ''}
                                    </span>
                                  </div>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    leftIcon={<Download className="h-3 w-3" aria-hidden="true" />}
                                    disabled={downloadMutation.isPending}
                                    onClick={() => downloadMutation.mutate(ev.evidence_id)}
                                  >
                                    Signed download
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}

                          {uploadPassportId === item.passport_id && (
                            <form
                              onSubmit={(e) => handleEvidenceUploadSubmit(e, item.passport_id)}
                              className="rv-panel-reveal space-y-2.5 border-l-2 border-[#144a37] bg-[#f4f0e8] py-3 pr-3 pl-3.5 text-xs"
                            >
                              {evidenceUploadMutation.isError && (
                                <ErrorAlert error={evidenceUploadMutation.error} />
                              )}
                              <div className="grid gap-2 sm:grid-cols-2">
                                <label className="block">
                                  <span className="font-medium text-[#151916]">Evidence type</span>
                                  <select
                                    value={evidenceType}
                                    onChange={(e) =>
                                      setEvidenceType(e.target.value as EvidenceType)
                                    }
                                    className="rv-input mt-1 min-h-8 sm:text-xs"
                                  >
                                    {EVIDENCE_TYPES.map((t) => (
                                      <option key={t} value={t}>
                                        {t}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className="block">
                                  <span className="font-medium text-[#151916]">
                                    Issuer (optional)
                                  </span>
                                  <input
                                    type="text"
                                    value={evidenceIssuer}
                                    onChange={(e) => setEvidenceIssuer(e.target.value)}
                                    placeholder="Accredited Lab…"
                                    className="rv-input mt-1 min-h-8 sm:text-xs"
                                  />
                                </label>
                              </div>
                              <label className="block">
                                <span className="font-medium text-[#151916]">
                                  File (PDF, PNG, or JPEG up to 10 MB)
                                </span>
                                <input
                                  type="file"
                                  required
                                  accept="application/pdf,image/png,image/jpeg"
                                  onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
                                  className="mt-1 block w-full text-xs"
                                />
                              </label>
                              <div className="flex justify-end">
                                <Button
                                  type="submit"
                                  variant="primary"
                                  size="sm"
                                  disabled={!evidenceFile}
                                  isLoading={evidenceUploadMutation.isPending}
                                  loadingText="Uploading…"
                                >
                                  Upload evidence
                                </Button>
                              </div>
                            </form>
                          )}
                        </div>
                        {editingPassportId === item.passport_id && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault()
                              editMutation.mutate(item.passport_id)
                            }}
                            className="rv-panel-reveal space-y-3 border-l-2 border-[#151916] bg-[#f4f0e8] py-3.5 pr-3.5 pl-4 text-xs"
                          >
                            <p className="font-semibold text-[#151916]">
                              Edit material passport details
                            </p>
                            {editMutation.isError && <ErrorAlert error={editMutation.error} />}
                            <div className="grid gap-2.5 sm:grid-cols-2">
                              <label className="block">
                                <span className="font-medium text-[#151916]">Material name</span>
                                <input
                                  type="text"
                                  required
                                  minLength={2}
                                  value={editMaterialName}
                                  onChange={(e) => setEditMaterialName(e.target.value)}
                                  className="rv-input mt-1 min-h-8 sm:text-xs"
                                />
                              </label>
                              <div className="grid grid-cols-2 gap-2">
                                <label className="block">
                                  <span className="font-medium text-[#151916]">Quantity</span>
                                  <input
                                    type="number"
                                    required
                                    min="0.01"
                                    step="any"
                                    value={editQuantity}
                                    onChange={(e) => setEditQuantity(e.target.value)}
                                    className="rv-input mt-1 min-h-8 tabular-nums sm:text-xs"
                                  />
                                </label>
                                <label className="block">
                                  <span className="font-medium text-[#151916]">Unit price</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={editUnitPrice}
                                    onChange={(e) => setEditUnitPrice(e.target.value)}
                                    className="rv-input mt-1 min-h-8 tabular-nums sm:text-xs"
                                  />
                                </label>
                              </div>
                              <label className="block">
                                <span className="font-medium text-[#151916]">
                                  Storage conditions
                                </span>
                                <input
                                  type="text"
                                  value={editStorage}
                                  onChange={(e) => setEditStorage(e.target.value)}
                                  className="rv-input mt-1 min-h-8 sm:text-xs"
                                />
                              </label>
                              <label className="block">
                                <span className="font-medium text-[#151916]">
                                  Contamination notes
                                </span>
                                <input
                                  type="text"
                                  value={editContamination}
                                  onChange={(e) => setEditContamination(e.target.value)}
                                  className="rv-input mt-1 min-h-8 sm:text-xs"
                                />
                              </label>
                              <label className="block sm:col-span-2">
                                <span className="font-medium text-[#151916]">Description</span>
                                <textarea
                                  rows={2}
                                  required
                                  minLength={10}
                                  value={editDescription}
                                  onChange={(e) => setEditDescription(e.target.value)}
                                  className="rv-input mt-1 min-h-[60px] sm:text-xs"
                                />
                              </label>
                            </div>
                            <div className="flex justify-end gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setEditingPassportId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="submit"
                                variant="primary"
                                size="sm"
                                isLoading={editMutation.isPending}
                                loadingText="Saving…"
                              >
                                Save changes
                              </Button>
                            </div>
                          </form>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ede8df] pt-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-expanded={isExpanded}
                          rightIcon={
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          }
                          onClick={() => toggleCardDetails(item.passport_id)}
                        >
                          {isExpanded ? 'Hide process specs' : 'Process & storage specs'}
                        </Button>

                        <div className="flex flex-wrap items-center gap-2">
                          {scopeMine &&
                            item.listing_status !== 'SUSPENDED' &&
                            item.listing_status !== 'ARCHIVED' && (
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                                onClick={() => startEditingPassport(item)}
                              >
                                {editingPassportId === item.passport_id
                                  ? 'Close editor'
                                  : 'Edit listing'}
                              </Button>
                            )}

                          {scopeMine &&
                            (item.listing_status === 'DRAFT' ||
                              item.listing_status === 'PAUSED') && (
                              <Button
                                variant="primary"
                                size="sm"
                                leftIcon={<UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />}
                                onClick={() => setPendingPublishId(item.passport_id)}
                              >
                                Publish listing
                              </Button>
                            )}
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingPublishId)}
        title="Publish material passport to marketplace?"
        description="Publishing makes this verified or supplier-declared passport visible in buyer matching queries. Supplier claims remain clearly distinct from LAB_VERIFIED measurements."
        confirmLabel="Publish listing"
        isPending={publishMutation.isPending}
        onConfirm={() => {
          if (pendingPublishId) {
            publishMutation.mutate(pendingPublishId)
          }
        }}
        onCancel={() => setPendingPublishId(null)}
      />
    </div>
  )
}
