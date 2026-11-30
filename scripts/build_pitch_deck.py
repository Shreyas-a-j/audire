"""Render the text-first submission PDF. Optional authoring tool, never a runtime dependency.

Requires reportlab and pypdf (bundled Codex authoring environment also works).
Run from any directory: python scripts/build_pitch_deck.py
"""
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph, Table, TableStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output/pdf/AUDIRE_Pitch_Deck.pdf"
W, H = 960, 540
PAPER, INK, GREEN, MUTED = map(HexColor, ["#FAF9F5", "#26332D", "#285841", "#52625A"])
FONT_DIR = Path("/usr/share/fonts/truetype/lato")
for name, filename in [("Lato", "Lato-Regular.ttf"), ("Lato-Bold", "Lato-Bold.ttf")]:
    pdfmetrics.registerFont(TTFont(name, str(FONT_DIR / filename)))
STYLES = {
    "body": ParagraphStyle("body", fontName="Lato", fontSize=18, leading=25, textColor=INK),
    "small": ParagraphStyle("small", fontName="Lato", fontSize=13, leading=18, textColor=MUTED),
    "title": ParagraphStyle("title", fontName="Lato-Bold", fontSize=34, leading=40, textColor=GREEN),
    "label": ParagraphStyle("label", fontName="Lato-Bold", fontSize=17, leading=23, textColor=GREEN),
    "table": ParagraphStyle("table", fontName="Lato", fontSize=17, leading=23, textColor=INK),
}
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
c = canvas.Canvas(str(OUTPUT), pagesize=(W,H), pageCompression=1, invariant=0)
c.setTitle("AUDIRE - Hackathon Pitch Deck")
c.setAuthor("AUDIRE")
c.setSubject("Problem, users, opportunity, dependencies, fallback and launch plan")


def text(value: str, x: float, y: float, width: float, style: str = "body") -> float:
    """y is the top edge in PDF coordinates. Reject clipped text before export."""
    p = Paragraph(value, STYLES[style])
    _, height = p.wrap(width, H)
    if y - height < 42:
        raise ValueError(f"Text overflows slide: {value[:80]}")
    p.drawOn(c,x,y-height)
    return y-height


def page(number: int, title: str | None = None) -> float:
    c.setFillColor(PAPER)
    c.rect(0,0,W,H,fill=1,stroke=0)
    c.setFillColor(MUTED)
    c.setFont("Lato",11)
    c.drawString(48,22,"AUDIRE / Prototype submission / 30 November 2026")
    c.drawRightString(W-48,22,f"{number} / 8")
    if title:
        return text(title,48,H-44,W-96,"title")-26
    return H-48


def block(label: str, body: str, x: float, y: float, width: float) -> float:
    y=text(label,x,y,width,"label")-7
    return text(body,x,y,width)-22


def link(label: str, url: str) -> str:
    return f'<link href="{escape(url, {chr(34): "&quot;"})}" color="#285841">{escape(label)}</link>'


# 1. Minimal typographic cover. All important content remains selectable text.
page(1)
c.setFillColor(GREEN);c.setFont("Lato-Bold",68);c.drawString(48,400,"AUDIRE")
y=text("A sent message is not necessarily<br/>a received message.",48,353,820,"title")-28
y=text("Voice-first school communication with reviewed multilingual notices and explicit parent acknowledgement.",48,y,770)-28
y=text("Working prototype for Indian schools",48,y,820,"label")-32
text(link("Try audire.vercel.app", "https://audire.vercel.app/")+"<br/>"+link("Code: github.com/Shreyas-a-j/audire", "https://github.com/Shreyas-a-j/audire"),48,y,820,"small")
c.showPage()

# 2. Problem and accountable users.
y=page(2,"Sending leaves a follow-up gap")
block("Teachers", "Repeat notices across chats, languages and phone calls, then chase replies.",48,y,395)
block("Parents", "Can miss written notices, prefer another language or need a callback at a better time.",515,y,395)
y-=145
block("School administrators", "Need a clear list of families that still require follow-up.",48,y,395)
block("AUDIRE's answer", "Keep the notice, teacher review and explicit parent response in one workflow. An answered call leaves acknowledgement pending.",515,y,395)
text("These are product hypotheses addressed by the prototype. No school pilot improvement is claimed.",48,92,855,"small")
c.showPage()

# 3. Workflow. Flat numbered text rather than a decorative diagram.
y=page(3,"A teacher stays in control")
for label,body in [
 ("01  Compose", "Dictate with external Wispr Flow, or type/paste. Choose classrooms and consented recipients."),
 ("02  Verify", "Check absolute IST dates, numbers and missing facts. Review English, Hindi and Kannada text and available audio."),
 ("03  Approve", "Confirm the current revision. Edits invalidate approval. Approval alone creates no calls."),
 ("04  Follow up", "Queue simulated calls. Key 1 acknowledges, 2 repeats and 3 requests a callback. The dashboard separates answers and responses."),
]:
 y=text(label,48,y,180,"label") if False else y
 text(label,48,y,180,"label")
 bottom=text(body,245,y,665)
 y=bottom-22
text("Public preview: fictional records stay in each browser. Docker: PostgreSQL persists drafts, approvals, jobs and responses. Real carrier calls remain unverified.",48,91,860,"small")
c.showPage()

# 4. Opportunity. Three original native text statistics, sourced and qualified.
y=page(4,"Teachers use it. Families benefit.")
text("Daily users: teachers and school office staff. Likely buyers: principals and administrators. Parents receive notices in a familiar language.",48,y,860)
y-=93
for x,big,caption in [(48,"14.67 lakh","schools"),(350,"1.03 crore","teachers"),(650,"24.72 crore","students")]:
 text(big,x,y,260,"title");text(caption,x,y-48,260,"label")
y-=111
text("Proposed first niche: Karnataka school communities using Kannada, English and Hindi. Discovery interviews will test language and follow-up needs.",48,y,860)
y-=76
text("Illustrative expansion: 100 schools x 20 teacher seats = 2,000 seats. Planning assumption only; no current adoption or forecast.",48,y,860,"small")
source="https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=159575&lang=2&reg=48"
text(link("Source: PIB Research, UDISE+ 2025-26, 17 Aug 2026 (Explainer 159575)",source)+"<br/>National system context, not AUDIRE customers, a serviceable-market estimate or a unique-parent count.",48,87,860,"small")
c.showPage()

# 5. Product evidence and truthful demonstration boundaries.
y=page(5,"A working prototype with clear boundaries")
left=block("Persistent Docker application", "Classrooms, parents and consent; drafts and history; limited deterministic extraction; editable verification and revision approval.",48,y,398)
left=block("Multilingual preparation", "Exact authored samples and synthetic CC0 audio in English, Hindi and Kannada. New text needs live providers or manual translation.",48,left,398)
right=block("Phone and follow-up", "Persistent simulated attempts, keypad events and acknowledgement analytics. Fictional contacts have no dialable phone numbers.",515,y,395)
right=block("Public browser preview", "Separate frontend-only walkthrough. Browser-local records, predefined sample hints and audio. No backend or API keys required.",515,right,395)
text("Real calls, live provider connectivity, production authentication, school adoption and improved outcomes remain unverified. The prototype demonstrates the workflow.",48,98,860,"small")
c.showPage()

# 6. The dependency table is real text, including its continuity column.
y=page(6,"Dependencies have explicit fallbacks")
rows=[
 ["Service", "Role", "If unavailable or too costly"],
 ["Wispr Flow", "External dictation; no API", "Type or paste into normal fields."],
 ["Gemini", "Optional backend extraction", "Limited deterministic parsing and manual review."],
 ["Sarvam AI", "Optional translation and speech", "Exact samples/manual text. New call audio needs a provider."],
 ["Twilio", "Optional unverified live calling", "Simulator continues. Real calling stays disabled without onboarding and consent gates."],
 ["Hosting", "Vercel preview; Docker full app", "Docker runs Next.js, FastAPI, PostgreSQL and the persistent queue worker."],
]
wrapped=[[Paragraph(escape(v),STYLES["label" if i==0 else "table"]) for v in row] for i,row in enumerate(rows)]
t=Table(wrapped,colWidths=[122,260,478],hAlign="LEFT")
t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LEFTPADDING",(0,0),(-1,-1),0),("RIGHTPADDING",(0,0),(-1,-1),18),("TOPPADDING",(0,0),(-1,-1),7),("BOTTOMPADDING",(0,0),(-1,-1),9)]))
_,height=t.wrap(860,440)
if y-height<112:raise ValueError("Dependency table exceeds its space")
t.drawOn(c,48,y-height)
text("Cost controls: one version per revision/language, cached audio, bounded attempts and school spend caps before live activation. On provider failure, pause real dispatch and retain drafts/manual review. No current price or verified live integration is claimed.",48,98,860,"small")
c.showPage()

# 7. Launch targets, not fictitious traction.
y=page(7,"First users before broad rollout")
y=block("First month: discovery", "Approach local principals and teacher communities. Target 10 interviews and 3 design-partner schools with 5 teachers each. These are proposed targets; no school is claimed as signed.",48,y,860)
y=block("Supervised pilot: evidence", "Begin with fictional notices. Use real contacts only after consent, authentication, privacy controls and telecom onboarding. Measure correction frequency, teacher preparation time, acknowledgement rate and unresolved follow-ups.",48,y,860)
y=block("Next 60 days: referrals", "Use measured feedback, teacher referrals and regional school associations to reach neighbouring schools. Add languages after fluent review and usable audio.",48,y,860)
text("Commercial hypothesis: school subscription plus transparent, capped voice usage. Validate willingness to pay and cost per notice before setting prices.",48,87,860,"small")
c.showPage()

# 8. Submission links and the finale scope.
y=page(8,"The next proof is a consented real-phone pilot")
y=text("The prototype demonstrates compose, review, approve, simulate, acknowledge and follow up.",48,y,860)-26
y=block("Before the full product", "Production identity/roles, stronger tenant/privacy operations, retention policies, verified Indian telephony onboarding, a small consented real-phone trial and fluent language/audio evaluation.",48,y,860)
y=block("Invitation", "Seeking 3 school design partners to test the workflow and understand teacher follow-up time. This is an invitation, not existing traction.",48,y,860)
y=text(link("Live browser preview: audire.vercel.app", "https://audire.vercel.app/")+"<br/>"+link("Code: github.com/Shreyas-a-j/audire", "https://github.com/Shreyas-a-j/audire"),48,y,860,"body")-19
text("Keyless startup: docker compose up --build<br/>Then open http://localhost:3000",48,y,860,"label")
c.showPage();c.save()
reader=PdfReader(OUTPUT)
assert len(reader.pages)==8
all_text="\n".join(p.extract_text() or "" for p in reader.pages)
for phrase in ["Wispr Flow","Gemini","Sarvam AI","Twilio","14.67 lakh","10 interviews","acknowledgement","docker compose up --build"]:
    assert phrase in all_text,phrase
for number,p in enumerate(reader.pages,1):
    assert len((p.extract_text() or "").strip())>150,number
print(f"Created {OUTPUT}: {len(reader.pages)} text-readable pages, {len(all_text.split())} extracted words")
