import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, CheckCircle2, Download, FileText, Sparkles, UploadCloud } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { StepProgress } from '../../components/EnterprisePrimitives'
import { EmptyState, ErrorAlert, LoadingState } from '../../components/FeedbackStates'
import { TrustBadge } from '../../components/TrustBadge'
import type {
  AttributeUnit,
  AvailabilityFrequency,
  EvidenceType,
  MaterialAttributeCreatePayload,
  MaterialExtractionDraft,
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
  uploadMaterialEvidence,
} from './materialsApi'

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
  const queryClient = useQueryClient()

  const isSupplier = profile?.memberships.some((m) => m.role === 'SUPPLIER') ?? false

  const [scopeMine, setScopeMine] = useState(isSupplier)
  const [filterCategory, setFilterCategory] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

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
    enabled: Boolean(accessToken),
  })

  const extractMutation = useMutation({
    mutationFn: () =>
      extractMaterialDraft(accessToken!, {
        description: aiDescription.trim(),
        context: aiContext.trim() || null,
      }),
    onSuccess: (draft) => {
      setAiDraft(draft)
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
      setCreatedBanner(
        `Created material passport draft ${res.passport_id} (${res.listing_status} · ${res.verification_status}).`,
      )
      setMaterialName('')
      setSourceProcess('')
      setDescription('')
      setMoisturePercent('')
      setAiDraft(null)
      await queryClient.invalidateQueries({ queryKey: ['materials'] })
    },
  })

  const publishMutation = useMutation({
    mutationFn: (passportId: string) => publishMaterialPassport(accessToken!, passportId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['materials'] })
    },
  })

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
      setEvidenceBanner(
        `Attached ${res.evidence_type} (${Math.max(1, Math.round(res.file_size_bytes / 1024))} KB) to private storage.`,
      )
      setUploadPassportId(null)
      setEvidenceFile(null)
      setEvidenceIssuer('')
      void queryClient.invalidateQueries({ queryKey: ['materials'] })
    },
  })

  const downloadMutation = useMutation({
    mutationFn: (evidenceId: string) => fetchEvidenceDownloadUrl(accessToken!, evidenceId),
    onSuccess: (res) => {
      window.open(res.download_url, '_blank', 'noopener,noreferrer')
    },
  })

  function handleEvidenceUploadSubmit(event: FormEvent<HTMLFormElement>, passportId: string) {
    event.preventDefault()
    if (!evidenceFile) return
    setEvidenceBanner(null)
    evidenceUploadMutation.mutate({ passportId })
  }

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-[#d4ddd6] bg-white p-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#132a22]">
          Material passports &amp; AI extraction
        </h1>
        <p className="mt-1.5 text-sm text-[#4a6258]">
          Extract draft passport fields from plain descriptions with Gemini, confirm every attribute
          before saving, and manage supplier listings or browse published materials.
        </p>
      </header>

      <section
        aria-labelledby="ai-extract-heading"
        className="rounded-xl border border-[#d4ddd6] bg-white p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebf0ec] pb-4">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-[#36498f]" aria-hidden="true" />
            <h2 id="ai-extract-heading" className="text-lg font-semibold text-[#132a22]">
              AI-assisted draft extractor
            </h2>
          </div>
          <TrustBadge variant="AI_EXTRACTED" />
        </div>

        <StepProgress
          steps={[
            {
              number: 1,
              label: 'Describe by-product stream',
              state: aiDraft || createdBanner ? 'done' : 'active',
            },
            {
              number: 2,
              label: 'Review & confirm Gemini draft',
              state: createdBanner ? 'done' : aiDraft ? 'active' : 'pending',
            },
            {
              number: 3,
              label: 'Save passport & attach evidence',
              state: createdBanner ? 'done' : 'pending',
            },
          ]}
        />

        <div className="flex flex-wrap gap-2">
          {DEMO_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setAiDescription(preset.text)}
              className="rounded-md border border-[#d4ddd6] bg-[#f8faf8] px-2.5 py-1 text-xs font-medium text-[#132a22] hover:bg-[#eaf0eb]"
            >
              Preset: {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleExtractSubmit} className="space-y-3">
          <div>
            <label htmlFor="ai-desc" className="block text-sm font-medium text-[#132a22]">
              Supplier material description
            </label>
            <textarea
              id="ai-desc"
              rows={3}
              required
              minLength={5}
              value={aiDescription}
              onChange={(e) => setAiDescription(e.target.value)}
              placeholder="Describe your by-product quantity, frequency, origin process, and observed properties..."
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ai-ctx" className="block text-sm font-medium text-[#132a22]">
              Additional storage or process notes (optional)
            </label>
            <input
              id="ai-ctx"
              type="text"
              value={aiContext}
              onChange={(e) => setAiContext(e.target.value)}
              placeholder="e.g., Covered dry shed storage in Kurunegala"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          {extractMutation.isError && <ErrorAlert error={extractMutation.error} />}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={extractMutation.isPending}
              className="inline-flex items-center gap-2 rounded-md bg-[#36498f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2a3972] disabled:opacity-55"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{extractMutation.isPending ? 'Extracting draft…' : 'Generate AI draft'}</span>
            </button>
          </div>
        </form>

        {aiDraft && (
          <div className="rv-panel-reveal rounded-lg border border-indigo-200 bg-indigo-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrustBadge variant="AI_EXTRACTED" />
                <span className="text-xs font-medium text-indigo-950">
                  Requires human review and confirmation before saving
                </span>
              </div>
              <button
                type="button"
                onClick={() => applyAiDraftToForm(aiDraft)}
                className="rounded-md bg-[#185a3f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#114430]"
              >
                Apply draft to passport form
              </button>
            </div>
            <div className="grid gap-2 text-xs text-indigo-950 sm:grid-cols-3">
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
              <p className="text-xs text-indigo-900">
                <span className="font-semibold">Missing fields to fill manually:</span>{' '}
                {aiDraft.missing_fields.join(', ')}
              </p>
            )}
          </div>
        )}
      </section>

      <section
        aria-labelledby="create-passport-heading"
        className="rounded-xl border border-[#d4ddd6] bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="create-passport-heading" className="text-lg font-semibold text-[#132a22]">
            Confirm &amp; create material passport draft
          </h2>
          <TrustBadge variant="SUPPLIER_DECLARED" />
        </div>

        {createdBanner && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{createdBanner}</span>
          </div>
        )}

        {createMutation.isError && (
          <div className="mt-4">
            <ErrorAlert error={createMutation.error} />
          </div>
        )}

        <form onSubmit={handleCreateSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="mat-name" className="block text-sm font-medium text-[#132a22]">
              Material name
            </label>
            <input
              id="mat-name"
              type="text"
              required
              minLength={2}
              value={materialName}
              onChange={(e) => setMaterialName(e.target.value)}
              placeholder="Rice Husk"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="mat-cat" className="block text-sm font-medium text-[#132a22]">
              Material category
            </label>
            <select
              id="mat-cat"
              value={categoryCode}
              onChange={(e) => setCategoryCode(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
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
            <label htmlFor="mat-proc" className="block text-sm font-medium text-[#132a22]">
              Source process
            </label>
            <input
              id="mat-proc"
              type="text"
              required
              minLength={2}
              value={sourceProcess}
              onChange={(e) => setSourceProcess(e.target.value)}
              placeholder="Rice milling"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="mat-qty" className="block text-sm font-medium text-[#132a22]">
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
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="mat-unit" className="block text-sm font-medium text-[#132a22]">
                Unit
              </label>
              <select
                id="mat-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as QuantityUnit)}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-2 py-2 text-sm"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mat-freq" className="block text-sm font-medium text-[#132a22]">
                Frequency
              </label>
              <select
                id="mat-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as AvailabilityFrequency)}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-2 py-2 text-sm"
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="mat-loc" className="block text-sm font-medium text-[#132a22]">
              Facility location
            </label>
            <input
              id="mat-loc"
              type="text"
              required
              minLength={2}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Kurunegala Industrial Zone"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="mat-district" className="block text-sm font-medium text-[#132a22]">
              District
            </label>
            <input
              id="mat-district"
              type="text"
              required
              minLength={2}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="Kurunegala"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="mat-moisture" className="block text-sm font-medium text-[#132a22]">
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
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="mat-price" className="block text-sm font-medium text-[#132a22]">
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
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="mat-curr" className="block text-sm font-medium text-[#132a22]">
                Currency (3-letter)
              </label>
              <input
                id="mat-curr"
                type="text"
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm uppercase"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mat-storage" className="block text-sm font-medium text-[#132a22]">
              Storage conditions (optional)
            </label>
            <input
              id="mat-storage"
              type="text"
              value={storageConditions}
              onChange={(e) => setStorageConditions(e.target.value)}
              placeholder="Covered dry shed"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="mat-contam" className="block text-sm font-medium text-[#132a22]">
              Contamination notes (optional)
            </label>
            <input
              id="mat-contam"
              type="text"
              value={contaminationNotes}
              onChange={(e) => setContaminationNotes(e.target.value)}
              placeholder="Free from plastic or chemical binders"
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="mat-desc" className="block text-sm font-medium text-[#132a22]">
              Detailed description
            </label>
            <textarea
              id="mat-desc"
              rows={2}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description of material characteristics, moisture, and generation stream..."
              className="mt-1.5 w-full rounded-md border border-[#c3d0c6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-md bg-[#185a3f] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
            >
              {createMutation.isPending ? 'Saving draft...' : 'Save passport draft'}
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="listings-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="listings-heading" className="text-lg font-semibold text-[#132a22]">
            Material listings
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setScopeMine(false)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                !scopeMine
                  ? 'bg-[#185a3f] text-white'
                  : 'border border-[#c3d0c6] bg-white text-[#132a22]'
              }`}
            >
              Published catalog
            </button>
            <button
              type="button"
              onClick={() => setScopeMine(true)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                scopeMine
                  ? 'bg-[#185a3f] text-white'
                  : 'border border-[#c3d0c6] bg-white text-[#132a22]'
              }`}
            >
              My organisation listings
            </button>
            <input
              type="search"
              aria-label="Search materials"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter name/process..."
              className="rounded-md border border-[#c3d0c6] bg-white px-3 py-1.5 text-xs"
            />
            <select
              aria-label="Filter by category"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rounded-md border border-[#c3d0c6] bg-white px-2.5 py-1.5 text-xs"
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
        {materialsQuery.isLoading && <LoadingState label="Loading material passports..." />}
        {materialsQuery.isError && (
          <ErrorAlert error={materialsQuery.error} onRetry={() => void materialsQuery.refetch()} />
        )}

        {materialsQuery.data && materialsQuery.data.items.length === 0 && (
          <EmptyState
            title="No material passports found"
            description={
              scopeMine
                ? 'Save a supplier passport draft above to start listing materials.'
                : 'No published listings match the selected category or search query.'
            }
          />
        )}

        {materialsQuery.data && materialsQuery.data.items.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {materialsQuery.data.items.map((item) => (
              <article
                key={item.passport_id}
                className="rv-interactive-card rounded-xl border border-[#d4ddd6] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[#132a22]">{item.material_name}</h3>
                    <p className="text-xs text-[#4a6258]">
                      {item.category_code} · {item.district} · {item.listing_status}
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

                <p className="text-sm text-[#324b42]">{item.description}</p>

                <div className="grid grid-cols-2 gap-2 border-t border-[#ebf0ec] pt-3 text-xs">
                  <div>
                    <span className="text-[#4a6258]">Supply:</span>{' '}
                    <span className="font-medium tabular-nums">
                      {item.quantity} {item.unit} ({item.availability_frequency})
                    </span>
                  </div>
                  <div>
                    <span className="text-[#4a6258]">Price:</span>{' '}
                    <span className="font-medium tabular-nums">
                      {item.unit_price !== null
                        ? `${item.unit_price} ${item.price_currency ?? ''}`
                        : 'On enquiry'}
                    </span>
                  </div>
                </div>

                {item.attributes.length > 0 && (
                  <div className="space-y-1.5 border-t border-[#ebf0ec] pt-3">
                    <p className="text-xs font-semibold text-[#132a22]">Attributes</p>
                    <div className="flex flex-wrap gap-2">
                      {item.attributes.map((attr) => (
                        <div
                          key={attr.attribute_id}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#d4ddd6] bg-[#f8faf8] px-2.5 py-1 text-xs"
                        >
                          <span className="font-medium">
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

                <div className="space-y-2 border-t border-[#ebf0ec] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#132a22]">
                      Private Evidence Files ({item.evidence.length})
                    </p>
                    {scopeMine &&
                      item.listing_status !== 'SUSPENDED' &&
                      item.listing_status !== 'ARCHIVED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEvidenceBanner(null)
                            setEvidenceFile(null)
                            setUploadPassportId(
                              uploadPassportId === item.passport_id ? null : item.passport_id,
                            )
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#c3d0c6] px-2.5 py-1 text-xs font-medium text-[#132a22] hover:bg-[#f3f5f1]"
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {uploadPassportId === item.passport_id
                              ? 'Close upload'
                              : 'Attach evidence'}
                          </span>
                        </button>
                      )}
                  </div>

                  {evidenceBanner && uploadPassportId === null && (
                    <div
                      role="status"
                      className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-950"
                    >
                      {evidenceBanner}
                    </div>
                  )}

                  {downloadMutation.isError && <ErrorAlert error={downloadMutation.error} />}

                  {item.evidence.length > 0 && (
                    <div className="space-y-1.5">
                      {item.evidence.map((ev) => (
                        <div
                          key={ev.evidence_id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#d4ddd6] bg-[#f8faf8] px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <TrustBadge variant="EVIDENCE_ATTACHED" />
                            <span className="font-medium text-[#132a22]">{ev.evidence_type}</span>
                            <span className="text-[#4a6258]">
                              {ev.mime_type} · {Math.max(1, Math.round(ev.file_size_bytes / 1024))}{' '}
                              KB
                              {ev.issuer ? ` · ${ev.issuer}` : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={downloadMutation.isPending}
                            onClick={() => downloadMutation.mutate(ev.evidence_id)}
                            className="inline-flex items-center gap-1 rounded border border-[#185a3f] px-2 py-1 text-xs font-semibold text-[#185a3f] hover:bg-emerald-50 disabled:opacity-55"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            <span>Signed download</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {uploadPassportId === item.passport_id && (
                    <form
                      onSubmit={(e) => handleEvidenceUploadSubmit(e, item.passport_id)}
                      className="space-y-2 rounded-lg border border-[#d4ddd6] bg-[#f8faf7] p-3 text-xs"
                    >
                      {evidenceUploadMutation.isError && (
                        <ErrorAlert error={evidenceUploadMutation.error} />
                      )}
                      <div className="grid gap-2 sm:grid-cols-2">
                        <label className="block">
                          <span className="font-medium text-[#132a22]">Evidence type</span>
                          <select
                            value={evidenceType}
                            onChange={(e) => setEvidenceType(e.target.value as EvidenceType)}
                            className="mt-1 w-full rounded border border-[#c3d0c6] bg-white px-2 py-1.5"
                          >
                            {EVIDENCE_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block">
                          <span className="font-medium text-[#132a22]">Issuer (optional)</span>
                          <input
                            type="text"
                            value={evidenceIssuer}
                            onChange={(e) => setEvidenceIssuer(e.target.value)}
                            placeholder="e.g. Accredited Lab"
                            className="mt-1 w-full rounded border border-[#c3d0c6] bg-white px-2 py-1.5"
                          />
                        </label>
                      </div>
                      <label className="block">
                        <span className="font-medium text-[#132a22]">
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
                        <button
                          type="submit"
                          disabled={!evidenceFile || evidenceUploadMutation.isPending}
                          className="rounded-md bg-[#185a3f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
                        >
                          {evidenceUploadMutation.isPending ? 'Uploading...' : 'Upload evidence'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {scopeMine && (item.listing_status === 'DRAFT' || item.listing_status === 'PAUSED') && (
                  <div className="flex justify-end border-t border-[#ebf0ec] pt-3">
                    <button
                      type="button"
                      disabled={publishMutation.isPending}
                      onClick={() => publishMutation.mutate(item.passport_id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#185a3f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#114430] disabled:opacity-55"
                    >
                      <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Publish listing</span>
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
