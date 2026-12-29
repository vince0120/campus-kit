"""Generate synthetic job emails, then check the parser and review queue.
Requires Python 3.10+ and Node 22+. No private email or network calls.
"""
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.policy import SMTP
from email.parser import BytesParser
from email.utils import format_datetime
from hashlib import sha256
from html import escape
from pathlib import Path
from tempfile import TemporaryDirectory
from collections import Counter
import json
import subprocess

SCRIPT = Path(__file__).with_suffix(".cjs")


def fingerprint(value):
    return sha256(value.encode()).hexdigest()


def key(i):
    return f"{i:016x}"


def ledger():
    roles = [
        ("Harbor Lab", "Research Intern", "HL-410"),
        ("Harbor Lab", "Product Intern", "HL-411"),
        ("Northlight", "Research Intern", "NL-101"),
        ("Harbor Lab", "Video Intern", "HL-406"),
        ("星桥科技", "数据实习生", "SQ-029"),
        ("星桥科技", "视觉实习生", "SQ-030"),
        ("四方工作室", "助教", "NL-101"),
        ("Northlight", "Product Intern", "NL-117"),
        ("Northlight", "Product Intern", "NL-118")
    ]
    jobs = [dict(company=c, role=r, code=n, applied="2026-11-01", id=key(i)) for i,(c,r,n) in enumerate(roles,1)]
    events = [dict(id=key(100+i), job=key(i), when="2026-11-04T10:21", note="",
                   digest=fingerprint("receipt "+str(i)), mid=fingerprint(f"ref-{i}@tracker.example"),
                   kind="rejected" if i==4 else "applied") for i in range(1,10)]
    return dict(format="campuskit-applications-1", jobs=jobs, events=events, tasks=[])


# Expected role numbers and minimum blocking reasons are specified before parsing.
# A zero means withhold any suggestion. Even an unambiguous match is not a write.
CASES = [
    ("company", "Harbor Lab update", "Thank you for applying.", [], 0, "many"),
    ("unnamed", "Online assessment", "See the link in our portal", [], 0, "weak"),
    ("role", "Research Intern", "Interview this Friday?", [], 0, "many"),
    ("one-field", "来自四方工作室的来信", "欢迎报名", [], 0, "weak"),
    ("account", "Your application", "Harbor Lab\nApplication ID: HL-411", [], 2, ""),
    ("same-id", "Application No. NL-101", "Next steps", [], 0, "many"),
    ("resolve-id", "Northlight", "Application No. NL-101\nWelcome.", [], 3, ""),
    ("id-only", "Application #HL-410", "Welcome", [], 1, ""),
    ("same-role", "Northlight — Product Intern", "Invitation to interview", [], 0, "many"),
    ("role-and-id", "Northlight — Product Intern", "Application ID: NL-118", [], 9, ""),
    ("no-prefix", "Application ID: HL-4110", "Application received", [], 0, "unknown"),
    ("cn-pair", "星桥科技发来面试邀请", "申请岗位：视觉实习生", [], 6, ""),
    ("cn-code", "申请编号：ＳＱ－０２９", "已收到申请", [], 5, ""),
    ("cn-mix", "星桥科技", "数据实习生 笔试\n申请编号：SQ-030", [], 0, "conflict"),
    ("cn-multi", "星桥科技", "数据实习生与视觉实习生", [], 0, "multiple"),
    ("cross-employer", "Northlight update", "Sorry, we chose other candidates.", [1], 0, "conflict"),
    ("closed", "Harbor Lab Video Intern", "Interview", [], 0, "closed"),
    ("closed-reply", "Re: Update", "Online assessment", [4], 0, "closed"),
    ("thread", "Re: Update", "Can you join tomorrow?", [5], 5, ""),
    ("thread-dual", "Re: Update", "Can you join tomorrow?", [1,2], 0, "conflict"),
    ("thread-tail", "Re: Update", "Interview", [999,2], 2, ""),
    ("wrong-employer", "Interview", "Company: Blue Whale\nApplication ID: HL-410", [], 0, "conflict"),
    ("wrong-role", "Interview", "Position: Librarian\nApplication ID: HL-410", [], 0, "conflict"),
    ("confused", "Harbor Lab", "Application ID HL-410\nApplication ID HL-411", [], 0, "multiple"),
    ("requisition", "Job ID: HL-411", "Requisition ID: HL-410\nJob req: NL-118", [], 0, "weak"),
    ("cn-req", "职位编号 SQ-029", "岗位编号 SQ-030", [], 0, "weak"),
    ("split", "Application notice", "Application identity", [], 0, "weak"),
    ("link", "Thanks", "https://host.example/?ref=HL-410\nWelcome", [], 0, "weak"),
    ("forward", "Fwd: Harbor Lab Research Intern", "Interview", [], 0, "review"),
    ("both-signals", "Harbor Lab Research Intern", "After your interview, we regret to inform you.", [], 1, ""),
    ("confirmation", "Harbor Lab — Product Intern", "We received your application.", [], 2, ""),
    ("reuse", "Harbor Lab Research Intern", "Interview", [], 0, "reused")
]

VARIANTS = ("plain", "html", "both", "gb18030", "attachment", "nested")


def create(name, subject, body, refs, idx, variant):
    msg = EmailMessage(policy=SMTP.clone(max_line_length=59))
    msg["From"] = "Recruiting desk <notice@shared.example>"
    msg["To"] = "Student <person@campus.example>"
    msg["Subject"] = subject
    dt = datetime(2026, 12, 3, 23, 50, tzinfo=timezone(timedelta(minutes=(-480, 330, 480)[idx % 3])))
    msg["Date"] = format_datetime(dt)
    mid = "ref-1@tracker.example" if name == "reuse" else f"letter-{idx}@tracker.example"
    msg["Message-ID"] = f"<{mid}>"
    if refs:
        msg["References"] = " ".join(f"<ref-{i}@tracker.example>" for i in refs)
        msg["In-Reply-To"] = f"<ref-{refs[-1]}@tracker.example>"
    distractor = "DO-NOT-INDEX Application ID: NL-117"
    text = body + "\n\nOn Monday, Someone wrote:\n> " + distractor
    html = ("<html><head><style>." + distractor + "{}</style></head><body>" +
            "".join("<p>" + escape(line) + "</p>" for line in body.splitlines()) +
            '<img src="https://pixel.example/open"><blockquote>' + distractor + "</blockquote></body></html>")
    if variant == "html":
        msg.set_content(html, subtype="html", cte="quoted-printable")
    else:
        msg.set_content(text, charset="gb18030" if variant == "gb18030" else "utf-8",
                        cte="base64" if variant in ("gb18030","attachment") else "quoted-printable")
    if variant == "both":
        msg.add_alternative(html, subtype="html", cte="base64")
    if variant == "attachment":
        msg.add_attachment(distractor.encode(), maintype="application", subtype="octet-stream", filename="说明.bin")
    if variant == "nested":
        nested=EmailMessage()
        nested["Subject"]="Interview"
        nested.set_content(distractor)
        msg.add_attachment(nested)
    for part_no, part in enumerate(msg.walk()):
        if part.is_multipart() and part.get_content_maintype()=="multipart":
            part.set_boundary(f"study-{idx}-{part_no}-boundary")
    data = msg.as_bytes()
    parsed=BytesParser(policy=SMTP).parsebytes(data)
    assert not parsed.defects
    stamp=parsed["date"].datetime.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    return data,stamp,fingerprint(mid)


def run(folder):
    checks,files=[],[]
    for name,sub,body,refs,expected,blocker in CASES:
        for variant in VARIANTS:
            data,stamp,mid=create(name,sub,body,refs,len(files),variant)
            file=folder/f"{name}-{variant}.eml"
            file.write_bytes(data)
            files.append(str(file))
            checks.append((name,variant,key(expected) if expected else "",blocker,stamp,mid,refs,sub,sha256(data).hexdigest()))
    result=subprocess.run(["node",str(SCRIPT)],input=json.dumps(dict(book=ledger(),files=files)),
                          capture_output=True,encoding="utf-8",check=True)
    rows=json.loads(result.stdout)
    counts=Counter()
    for row,check in zip(rows,checks,strict=True):
        name,variant,expected,blocker,stamp,mid,refs,sub,digest=check
        best,blocks,hints,date,attached,quoted,identity,parents,leaked,subject,raw,html=row
        assert best==expected and (not blocker or blocker in blocks), (check,row)
        assert date==stamp and identity==mid and raw==digest and subject==sub, (check,row)
        assert parents==[fingerprint(f"ref-{i}@tracker.example") for i in refs], (check,row)
        assert quoted and not leaked and html==(variant=="html"), (check,row)
        assert attached==int(variant in ("attachment","nested")), (check,row)
        if name=="both-signals":
            assert set(hints)=={"interview","rejected"}, (check,row)
        counts["suggest" if expected else "hold"]+=1
        counts["excluded_attachments"]+=attached
        counts["quoted"]+=int(quoted)
        counts["thread"]+=int(bool(refs))
    print(len(CASES),"scenarios x",len(VARIANTS),"MIME variants =",len(rows),dict(counts))


if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        run(Path(directory))
