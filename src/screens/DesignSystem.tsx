import { useState } from 'react'
import { Mail, Plus, Download } from 'lucide-react'
import { AlertBanner, Button, Card, CardHeader, Checkbox, Field, PageHeader, PasswordInput, Select, StatusChip, TextInput, type ChipStatus } from '../components/ui'

const SWATCHES: [string, [string, string][]][] = [
  ['Surfaces', [['Page', '#F4F5F4'], ['Card', '#FFFFFF'], ['Input', '#F3F4F1'], ['Table header', '#E1E3DE'], ['Border', '#C6C7C2'], ['Input border', '#828C6F']]],
  ['Brand', [['Primary', '#2A5D34'], ['Hover', '#346147'], ['Active nav', '#4E715C'], ['Selected row', '#E5ECE7'], ['Deep green', '#183E2C'], ['Sand accent', '#D9C3A6'], ['Attention', '#E3CDBD']]],
  ['Text', [['Primary', '#252925'], ['Muted', '#6B7166'], ['On primary', '#FFFFFF']]],
]

const CHIPS: ChipStatus[] = ['Raw Material', 'Final Product', 'OK / Active', 'Low Stock', 'Near Expiry', 'Delivery Difference', 'Suspended']

export function DesignSystem() {
  const [checked, setChecked] = useState(true)
  return (
    <>
      <PageHeader eyebrow="Administration · Reference" title="RMO Design System" description="Tokens and components used across Warehouse & Inventory Operations." />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Color tokens" />
          <div className="p-6 space-y-5">
            {SWATCHES.map(([group, items]) => (
              <div key={group}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-2">{group}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                  {items.map(([n, c]) => (
                    <div key={n}>
                      <div className="h-12 rounded-lg border border-line/70" style={{ background: c }} />
                      <p className="mt-1.5 text-xs font-semibold text-ink">{n}</p>
                      <p className="text-[11px] text-muted font-mono">{c}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Typography" />
            <div className="p-6 space-y-3">
              <p className="font-heading text-2xl text-ink">Lexend 600 · Page heading</p>
              <p className="font-heading text-[17px] text-ink">Lexend 600 · Card heading</p>
              <p className="font-heading font-semibold text-[30px] leading-none text-ink">12,480</p>
              <p className="text-[15px] text-ink">Source Sans 3 400 · Body copy for tables, inputs and descriptions.</p>
              <p className="text-sm font-semibold text-ink">Source Sans 3 600 · Labels and emphasis</p>
            </div>
          </Card>
          <Card>
            <CardHeader title="Buttons & status chips" />
            <div className="p-6 space-y-5">
              <div className="flex flex-wrap gap-2">
                <Button icon={Plus}>Primary</Button>
                <Button variant="secondary" icon={Download}>
                  Secondary
                </Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {CHIPS.map((c) => (
                  <StatusChip key={c} status={c} />
                ))}
              </div>
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader title="Alert banners" />
          <div className="p-6 grid gap-3 md:grid-cols-2">
            <AlertBanner variant="error" title="Delivery difference detected" message="GRN-20518 is 40 units short against PO-7781." />
            <AlertBanner variant="warning" title="Low stock threshold reached" message="RM-1042 has fallen below its reorder point." />
            <AlertBanner variant="success" title="Put-away completed" message="184 units stored across 12 bin locations." />
            <AlertBanner variant="info" title="Cycle count scheduled" message="Zone B counts begin Thursday at 06:00." />
          </div>
        </Card>

        <Card>
          <CardHeader title="Form controls" />
          <div className="p-6 grid gap-4 md:grid-cols-3">
            <Field label="Email address" htmlFor="ds-email">
              <TextInput id="ds-email" icon={Mail} placeholder="name@rmo.eg" />
            </Field>
            <Field label="Password" htmlFor="ds-pw">
              <PasswordInput id="ds-pw" placeholder="Enter password" />
            </Field>
            <Field label="Warehouse zone" htmlFor="ds-zone">
              <Select id="ds-zone" defaultValue="B">
                <option value="A">Zone A · Raw materials</option>
                <option value="B">Zone B · Final products</option>
              </Select>
            </Field>
            <Field label="Bin location" htmlFor="ds-bin" error="Bin B-14-03 is at full capacity.">
              <TextInput id="ds-bin" defaultValue="B-14-03" invalid />
            </Field>
            <div className="flex items-end pb-2">
              <Checkbox label="Keep me signed in" checked={checked} onChange={setChecked} />
            </div>
          </div>
        </Card>
      </div>
    </>
  )
}
