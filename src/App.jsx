import React, { useMemo, useRef, useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./components/ui/card.jsx";
import { Button } from "./components/ui/button.jsx";
import { Input } from "./components/ui/input.jsx";
import { Label } from "./components/ui/label.jsx";
import { Textarea } from "./components/ui/textarea.jsx";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./components/ui/tabs.jsx";
import { Separator } from "./components/ui/separator.jsx";
import { toast } from "sonner";
import { Download, QrCode, Moon, Sun, ImagePlus, Trash2 } from "lucide-react";
import QRCode from "qrcode";

const nice = (...cls) => cls.filter(Boolean).join(" ");
const Field = ({ label, children, helper }) => (
  <div className="space-y-2">
    <Label className="text-sm font-medium text-muted-foreground">{label}</Label>
    {children}
    {helper ? <p className="text-xs text-muted-foreground/70">{helper}</p> : null}
  </div>
);

const defaultContact = { firstName:"", lastName:"", org:"", title:"", email:"", phoneMobile:"", phoneWork:"", phoneHome:"", website:"", street:"", city:"", state:"", postalCode:"", country:"", notes:"" };

export default function App() {
  const [dark, setDark] = useState(false);
  const [contact, setContact] = useState(defaultContact);
  const [qrUrl, setQrUrl] = useState("");
  const [vcfBlobUrl, setVcfBlobUrl] = useState("");
  const [logo, setLogo] = useState(null);
  const canvasRef = useRef(null);

  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  const onChange = (name) => (e) => setContact((c) => ({ ...c, [name]: e.target.value }));
  const hasAnyData = useMemo(() => Object.values(contact).some((v) => String(v || "").trim().length), [contact]);

  const buildVCard = () => {
    const lines = ["BEGIN:VCARD","VERSION:3.0"];
    const n = [contact.lastName, contact.firstName, "", "", ""].join(";");
    const fn = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
    if(fn) lines.push(`FN:${escapeVCard(fn)}`);
    if(n.replace(/;+$/g, "").replace(/^;+/, "")) lines.push(`N:${escapeVCard(n)}`);
    if(contact.title) lines.push(`TITLE:${escapeVCard(contact.title)}`);
    if(contact.org) lines.push(`ORG:${escapeVCard(contact.org)}`);
    if(contact.phoneMobile) lines.push(`TEL;TYPE=CELL:${normalizePhone(contact.phoneMobile)}`);
    if(contact.phoneWork) lines.push(`TEL;TYPE=WORK:${normalizePhone(contact.phoneWork)}`);
    if(contact.phoneHome) lines.push(`TEL;TYPE=HOME:${normalizePhone(contact.phoneHome)}`);
    if(contact.email) lines.push(`EMAIL;TYPE=INTERNET:${contact.email}`);
    if(contact.website) lines.push(`URL:${ensureHttp(contact.website)}`);
    const adrParts = ["", "", contact.street, contact.city, contact.state, contact.postalCode, contact.country];
    if(adrParts.some((x)=>(x||"").trim())) lines.push(`ADR:${adrParts.map(escapeVCard).join(";")}`);
    if(contact.notes) lines.push(`NOTE:${escapeVCard(contact.notes)}`);
    lines.push("END:VCARD");
    return lines.join("\n");
  };

  const generateQR = async () => {
    if (!hasAnyData) return toast.error("Please fill at least one field before creating the barcode.");
    const vcard = buildVCard();
    const opts = { errorCorrectionLevel: "H", margin: 2, width: 1000, color: { dark: "#000000", light: "#ffffff" } };
    const dataUrl = await QRCode.toDataURL(vcard, opts);
    setQrUrl(dataUrl);
    const blob = new Blob([vcard], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    setVcfBlobUrl((prev)=>{if(prev) URL.revokeObjectURL(prev); return url;});

    if(canvasRef.current && logo) {
      const base = new Image();
      base.onload = () => {
        const cvs = canvasRef.current, ctx = cvs.getContext("2d");
        cvs.width = base.width; cvs.height = base.height; ctx.drawImage(base,0,0);
        const logoImg = new Image();
        logoImg.onload = () => {
          const size = Math.round(Math.min(base.width, base.height) * 0.18);
          const pad = Math.round(size * 0.12);
          const total = size + pad*2;
          const x = (base.width - total)/2, y = (base.height - total)/2;
          roundRect(ctx,x,y,total,total,Math.max(8,Math.round(total*0.1)));
          ctx.fillStyle = "#fff"; ctx.fill();
          ctx.drawImage(logoImg,x+pad,y+pad,size,size);
          setQrUrl(cvs.toDataURL("image/png"));
        };
        logoImg.src = logo;
      };
      base.src = dataUrl;
    }
    toast.success("Barcode created!");
  };

  const onPickLogo = async (e) => {
    const file = e.target.files?.[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setLogo(ev.target.result);
    reader.readAsDataURL(file);
  };

  const clearLogo = () => setLogo(null);
  const resetAll = () => { setContact(defaultContact); setQrUrl(""); setLogo(null); setVcfBlobUrl((u)=>{if(u) URL.revokeObjectURL(u); return ""}); toast("Cleared"); };

  const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(" ");

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-background dark:from-gray-900 dark:via-gray-900 dark:to-gray-900">
      <header className="sticky top-0 z-20 backdrop-blur supports-[backdrop-filter]:bg-background/70 border-b">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-2xl bg-primary/10 grid place-items-center"><QrCode className="size-5" /></div>
            <h1 className="text-xl font-semibold tracking-tight">ManiCode</h1>
            <span className="text-sm text-muted-foreground hidden sm:inline">— Contact QR Maker</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => setDark((d) => !d)} aria-label="Toggle theme" title="Toggle theme">
              {dark ? <Sun className="size-5"/> : <Moon className="size-5"/>}
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  let r = await fetch('/api/logout', { method: 'POST', credentials: 'include' })
                  if (!r.ok && r.status === 404) {
                    await fetch('http://localhost:5174/api/logout', { method: 'POST', credentials: 'include' })
                  }
                } catch {}
                window.location.reload()
              }}
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 grid lg:grid-cols-2 gap-6">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Contact Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <Tabs defaultValue="basic" className="w-full">
              <TabsList className="grid grid-cols-3 w-full">
                <TabsTrigger value="basic">Basic</TabsTrigger>
                <TabsTrigger value="phones">Phones</TabsTrigger>
                <TabsTrigger value="address">Address</TabsTrigger>
              </TabsList>
              <TabsContent value="basic" className="space-y-4 pt-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="First name"><Input value={contact.firstName} onChange={onChange("firstName")} placeholder="Aneesh" /></Field>
                  <Field label="Last name"><Input value={contact.lastName} onChange={onChange("lastName")} placeholder="Kumar" /></Field>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Organization"><Input value={contact.org} onChange={onChange("org")} placeholder="Company" /></Field>
                  <Field label="Job title"><Input value={contact.title} onChange={onChange("title")} placeholder="Title" /></Field>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Email"><Input value={contact.email} onChange={onChange("email")} placeholder="name@company.com" type="email" /></Field>
                  <Field label="Website"><Input value={contact.website} onChange={onChange("website")} placeholder="example.com" /></Field>
                </div>
                <Field label="Notes"><Textarea value={contact.notes} onChange={onChange("notes")} placeholder="Any extra info..." rows={3} /></Field>
              </TabsContent>
              <TabsContent value="phones" className="space-y-4 pt-4">
                <div className="grid sm:grid-cols-3 gap-4">
                  <Field label="Mobile"><Input value={contact.phoneMobile} onChange={onChange("phoneMobile")} placeholder="+91 93613 28721" /></Field>
                  <Field label="Work"><Input value={contact.phoneWork} onChange={onChange("phoneWork")} placeholder="+91 422 7161000" /></Field>
                  <Field label="Home"><Input value={contact.phoneHome} onChange={onChange("phoneHome")} placeholder="" /></Field>
                </div>
              </TabsContent>
              <TabsContent value="address" className="space-y-4 pt-4">
                <Field label="Street"><Input value={contact.street} onChange={onChange("street")} placeholder="123/4, Sangothipalayam Road, Arasur Post" /></Field>
                <div className="grid sm:grid-cols-3 gap-4">
                  <Field label="City"><Input value={contact.city} onChange={onChange("city")} placeholder="Coimbatore" /></Field>
                  <Field label="State"><Input value={contact.state} onChange={onChange("state")} placeholder="Tamil Nadu" /></Field>
                  <Field label="Postal code"><Input value={contact.postalCode} onChange={onChange("postalCode")} placeholder="641407" /></Field>
                </div>
                <Field label="Country"><Input value={contact.country} onChange={onChange("country")} placeholder="India" /></Field>
              </TabsContent>
            </Tabs>

            <Separator />

            <div className="grid sm:grid-cols-2 gap-4 items-end">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-muted-foreground">Center logo (optional)</Label>
                <div className="flex items-center gap-3">
                  <Input type="file" accept="image/*" onChange={onPickLogo} className="max-w-xs" />
                  {logo ? (
                    <div className="flex items-center gap-2">
                      <img src={logo} alt="logo" className="h-10 w-10 object-contain rounded-md border bg-white" />
                      <Button variant="secondary" size="icon" onClick={clearLogo} title="Remove logo"><Trash2 className="size-4"/></Button>
                    </div>
                  ) : (
                    <div className="size-10 rounded-md border grid place-items-center text-muted-foreground/70"><ImagePlus className="size-5"/></div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">PNG with transparent background works best.</p>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={resetAll}>Reset</Button>
                <Button onClick={generateQR} className="gap-2"><QrCode className="size-4"/>Create Barcode</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Preview & Export</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-2xl border p-4 grid place-items-center min-h-[16rem] bg-background">
                {qrUrl ? (
                  <img src={qrUrl} alt="Contact QR" className="w-full h-auto max-w-[420px] rounded-xl shadow" />
                ) : (
                  <div className="text-center text-muted-foreground text-sm">Fill a few fields and press <span className="font-medium">Create Barcode</span>.</div>
                )}
                <canvas ref={canvasRef} className="hidden" />
              </div>
              <div className="rounded-2xl border p-4 bg-muted/40">
                <h3 className="font-semibold mb-2">What will be saved</h3>
                {!hasAnyData ? (
                  <p className="text-sm text-muted-foreground">No data yet. Add any details—none are mandatory.</p>
                ) : (
                  <ul className="text-sm space-y-1">
                    {[contact.firstName, contact.lastName].some(Boolean) ? <li><span className="text-muted-foreground">Name:</span> {[contact.firstName, contact.lastName].filter(Boolean).join(" ")}</li> : null}
                    {contact.title ? <li><span className="text-muted-foreground">Title:</span> {contact.title}</li> : null}
                    {contact.org ? <li><span className="text-muted-foreground">Organization:</span> {contact.org}</li> : null}
                    {contact.email ? <li><span className="text-muted-foreground">Email:</span> {contact.email}</li> : null}
                    {contact.phoneMobile ? <li><span className="text-muted-foreground">Mobile:</span> {contact.phoneMobile}</li> : null}
                    {contact.phoneWork ? <li><span className="text-muted-foreground">Work:</span> {contact.phoneWork}</li> : null}
                    {contact.phoneHome ? <li><span className="text-muted-foreground">Home:</span> {contact.phoneHome}</li> : null}
                    {[contact.street, contact.city, contact.state, contact.postalCode, contact.country].some(Boolean) ? (
                      <li><span className="text-muted-foreground">Address:</span> {[contact.street, contact.city, contact.state, contact.postalCode, contact.country].filter(Boolean).join(", ")}</li>
                    ) : null}
                    {contact.website ? <li><span className="text-muted-foreground">Website:</span> {ensureHttp(contact.website)}</li> : null}
                    {contact.notes ? <li className="line-clamp-3"><span className="text-muted-foreground">Notes:</span> {contact.notes}</li> : null}
                  </ul>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <Button variant="secondary" disabled={!vcfBlobUrl} onClick={() => download(vcfBlobUrl, `${[contact.firstName, contact.lastName].filter(Boolean).join(" ") || "contact"}.vcf`)} className="gap-2"><Download className="size-4"/>Download VCF</Button>
              <Button disabled={!qrUrl} onClick={() => download(qrUrl, `${[contact.firstName, contact.lastName].filter(Boolean).join(" ") || "contact"}_QR.png`)} className="gap-2"><Download className="size-4"/>Download QR PNG</Button>
            </div>
            <p className="text-xs text-muted-foreground">Tip: iOS and Android address books will parse this vCard QR. Only the fields you filled are included.</p>
          </CardContent>
        </Card>
      </main>

      <footer className="max-w-6xl mx-auto px-4 py-8 text-center text-xs text-muted-foreground">Built with ❤ by <span className="font-medium">ManiCode</span></footer>
    </div>
  );
}

function escapeVCard(str="") {return String(str).replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");}
function normalizePhone(p="") {return p.replace(/\s+/g,"").replace(/[^+\d]/g,"");}
function ensureHttp(url="") {if(!url)return"";return /^https?:\/\//i.test(url)?url:`https://${url}`;}
function download(url, filename) {const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();}
function roundRect(ctx,x,y,w,h,r){const radius=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+radius,y);ctx.arcTo(x+w,y,x+w,y+h,radius);ctx.arcTo(x+w,y+h,x,y+h,radius);ctx.arcTo(x,y+h,x,y,radius);ctx.arcTo(x,y,x+w,y,radius);ctx.closePath();}
