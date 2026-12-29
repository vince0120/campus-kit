'use strict';
const CampusEnglish=(()=>{
 // Card copy is deliberately shorter than the long-form README.
 const cards={
   meet:['Group Availability','Find a time everyone can attend. Collect replies and check calendars before meeting.','meeting availability scheduling ICS'],
   due:['Notice to Calendar','Turn dates in Chinese class messages into calendar events. Check conflicts and reschedules.','deadline reminder chat notice ICS'],
   replay:['Replay Cards','Search lecture captions, loop the tricky part and turn it into a flashcard.','Anki SRT VTT audio video revision'],
   bind:['Assignment Binder','Crop, mask and arrange photos into a size-limited A4 PDF.','homework photo pdf compress'],
   rota:['Duty Rota','Share weekend shifts fairly. Respect time off and keep announced duties fixed.','dorm cleaning roster calendar ICS'],
   folio:['Lecture Index','Find terms across multiple PDFs, check the original pages and print a study index.','slides revision notes course search'],
   collect:['Submission Check','Compare files with a roster, resolve duplicates and bundle submissions in a ZIP.','class assignment submission student ID'],
   share:['Group Ledger','Split expenses across friends, apply refunds and settle balances to the cent.','group trip bill split money budget'],
   views:['Three-View Lab','Build a 3D shape from three silhouettes. Find different solutions and print a worksheet.','cube geometry puzzle isometric blocks',true],
   plan:['Course Planner','Compare sections across alternating weeks, campus travel and existing events.','schedule timetable class conflict ICS'],
   pitch:['Rehearsal Timer','Present slides in a separate window. Time handovers and export rehearsal timestamps.','presentation defense PDF team talk'],
   motion:['Motion Lab','Mark a moving object frame by frame. Calibrate distance and fit velocity and acceleration.','physics experiment tracking video'],
   cite:['Citation Check','Match LaTeX citations to BibTeX entries and review ambiguous keys before editing a copy.','paper reference writing thesis'],
   pair:['Paired Runs','Compare experiments on the same samples or seeds. Check missing runs and plot differences.','confidence interval experiment science CSV JSONL'],
   review:['Exam Planner','Plan backwards from exams and see where the remaining study time falls short.','finals revision calendar ICS schedule'],
   credits:['Credit Planner','Check graduation credits, module limits and courses counted in two places.','graduation credits requirements'],
   scrub:['Photo Check','Inspect location tags and cover visible details before sending event photos.','EXIF GPS image privacy photo metadata'],
   survey:['Survey Scoring','Check reversed questions, missing answers and duplicate IDs. Export scores and reliability.','research questionnaire Cronbach alpha'],
   grade:['Final Exam Target','See what mark you need on the final under different grading and rounding rules.','score grade calculator weight percent'],
   handout:['Lecture Handouts','Combine PDF slides, add note space and arrange pages for double-sided printing.','duplex study notes print'],
   peer:['Peer Review Planner','Assign reviewers outside each team and rebalance tasks when a reviewer drops out.','assignment peer assessment'],
   bubble:['Paper Quiz','Print a practice sheet, review marks from a photo and retry only missed questions.','OMR exam answer sheet'],
   dedupe:['Reference Deduplication','Find potential duplicates across paper libraries and decide which fields to keep.','RIS BibTeX CSL Zotero literature'],
   screen:['Two-Reader Screening','Screen abstracts independently, reconcile decisions and export a reading list.','systematic review research paper evidence'],
   vote:['Card Poll','Scan paper cards twice. Compare the same students’ choices before and after discussion.','peer instruction classroom polling teacher camera',true],
   uncertainty:['Uncertainty Lab','Check units and propagate uncertainty. See what cancels when two readings share a zero point.','physics lab measurement GUM uncertainty',true],
   sync:['Caption Sync','Fix drifting lecture subtitles. Start a new section after a cut and keep a reusable timing sheet.','SRT WebVTT video captions retime lecture sync',true],
   receipt:['Receipt Match','Match split payments to invoices and organize a club’s original receipts in one ZIP. CNY only.','expenses reimbursement student clubs receipt split payments invoices attachments',true],
   changes:['Exam Changes','Compare schedules by course and section. Spot room moves or new times even when rows are reordered.','final exams university timetable Excel XLSX CSV TSV diff compare schedule',true],
   slots:['Interview Planner','Schedule student club interviews. Collect availability, keep confirmed appointments and find where one extra seat would help.','interviews time slots preferences signups students teams scheduling appointments volunteers',true],
   board:['Board Merge','Line up board photos and recover blocked writing from another shot. Keep gaps visible and trace every source.','chalkboard whiteboard blackboard classroom notes scans pictures perspective correction overlays',true],
   plot:['Plot Reader','Read coordinates and error bars from a photographed chart. Trace one color and verify against known grid intersections.','figure graph digitizer digitize axes log scale bars bounds uncertainty chart data perspective curve csv',true],
   links:['Link Cards','Build QR slides and printable cards in batches. Keep URLs readable and check printed codes from photos.','classroom club events links projection slides sharing code scan labels static batch sheets',true],
   mix:['Group Rotation','Plan rotating groups, check repeat partners and adjust one absence without changing past rounds.','classroom social golfer people groups teams discussion pair balanced absences attendance',true],
   delta:['Slide Changes','Map old lecture pages to a revised PDF, compare figures and update your notes after checking uncertain matches.','compare pdf differences slide versions lecture reorder insert course material edits notes reprint handout',true],
   audit:['Timetable Audit','Compare a class list or a weekly grid with an exported calendar. Find missing sessions, duplicates and room changes.','excel xlsx csv school ics timetable schedule calendar exceptions missing courses odd even weeks',true],
   rooms:['Study Stops','Compare one room with a change between classes. Include walking, packing and time to arrive early.','library available rooms study schedule walking campus quiet discussion power XLSX ICS',true],
   cue:['Slide Finder','Jump to every visit to a PDF slide in a lecture recording. Compare frames and export chapters.','lecture slide recording timestamps MP4 WebM subtitle video SRT VTT captions revisits course',true],
   calibrate:['Calibration Lab','Check a linear fit with repeated standards, compare sweeps and invert the prediction band for a new reading.','physics sensor residuals inverse prediction interval regression lack of fit XLSX CSV',true],
   burst:['Burst Desk','Group similar event shots and zoom two photos in sync. Collect picks from an offline ballot and export copies in order.','club event team photography photo culling contact sheet bursts voting side by side JPEG',true],
   shuttle:['Shuttle Planner','Find the latest time to leave for class. Test a delayed transfer, compare earlier rides and set a reminder.','bus transfer timetable commute shuttle campus late missed departure bus stop schedule transport XLSX ICS return',true],
   deck:['Deck Check','Find linked media in a PPTX and embed your local video, audio and images in a new copy.','slides presentation powerpoint file video audio images broken media links classroom offline fonts transfer',true],
   notebook:['Notebook Pack','Check Python paths, bundle selected inputs with the notebook and spot cells that may need a fresh run.','jupyter ipynb data python file paths broken notebook zip missing input assignment run all csv homework',true],
   fit:['Bed Fit','Test an STL at full size, turn it on a printer bed, flag open edges and save a positioned copy.','STL 3d printer model mesh maker rotation margin dimensions print bed diagonal',true],
   circuit:['Lab Circuit','Rotate teams through lab stations, freeze completed rounds and share routes by QR when equipment goes offline.','station rotation lab teams equipment capacity visits schedule timetable',true],
   spread:['Spread Reader','Split two-page scans for your phone. Adjust the binding, keep covers and panoramas whole, then export a new PDF.','book scans split double pages pdf crop reading gutter right to left rtl textbook',true],
   ocr:['Scan Finder','Find terms in scanned handouts, compare the text with the original and save page notes or a searchable PDF.','offline optical character recognition OCR select copy text layer image scan photo extract Chinese English PDF',true],
   grid:['Timetable Lens','Read a timetable screenshot, check rooms and bell times, and save a class calendar with reminders.','weekly timetable screenshot class schedule bell time calendar image OCR import ICS room lectures',true],
   mask:['Recall Sheet','Cover PDF highlights or diagram labels. Reveal one prompt at a time and retry what you missed.','image occlusion active recall masks exam revision study notes highlights flashcards practice answer key',true],
   stack:['Flashcard Pack','Build an Anki deck from a spreadsheet. Check pictures, missing answers and duplicate IDs.','apkg anki deck flashcards csv tsv xlsx excel picture questions answers recall sheet',true],
   duo:['Parallel Captions','Pair two existing subtitle tracks, hide a side for dictation and export bilingual notes.','captions listening practice worksheet dual subtitles srt vtt shadowing',true],
   notes:['Slide Notes','Put PowerPoint speaker notes and your own questions in an editable Word handout. Add a PDF for pictures.','pptx speaker notes two slides per page lecture notes docx print',true],
   swap:['Section Swap','Find reciprocal swaps or rotations for linked classes. Preview who is affected if someone withdraws.','tutorial lab course section change swap class exchange switch timetable rotation',true],
   poster:['Poster Tiles','Print a large poster on ordinary sheets. Move joins away from QR codes and replace one tile at a time.','tile printing poster split print A4 A3 overlap large format trim PDF image assembly calibration',true],
   gap:['Pause Skipper','Shorten long pauses in a recording. Retime captions and notes, then trace any moment back to the original.','lecture audio recording silence skip silence remove pauses trim gaps shorten recording transcript retime export WAV MP3 M4A SRT VTT timestamps bookmarks',true],
   xref:['Reference Rescue','Check Word cross-references against an older draft. Restore lost bookmarks in a copy without changing the original text.','Word docx bookmark cross-reference captions reference source not found broken link field report table pageref',true],
   rank:['Topic Match','Assign projects from ranked choices, compare two rules and see which extra seat can shorten the waitlist.','project allocation preference ranking supervisor course assignment capacity wait list waitlist shared quota',true],
   gutter:['Binding Proof','Check the inner margins of facing PDF pages, start chapters on a front and test both sides of one sheet.','binding thesis print margins gutter double sided printing odd even blank pages duplex proof sheets',true],
   curve:['Training Curves','Reconnect logs after a restart. Trace discarded peaks and export the chart with an audit of every observation.','TensorBoard MLflow training step resume checkpoint csv JSONL trainer_state loss accuracy tfevents',true],
   dorm:['Dorm Layout','Drag furniture to scale. Check the door swing, try a suitcase route and compare a small shift with turning the bag.','student housing room plan move in clearance wardrobe moving boxes layout floor plan',true],
   apply:['Application Inbox','Two roles at one company? Match replies by application ID, role and thread before recording a change.','internships offers recruiter email application log EML follow-ups job hunt',true],
   flow:['Résumé Order','Compare two visually identical PDFs. Follow the text across columns, reorder lines and check what a form pasted.','résumé resume cv ats text extraction PDF order layout job applications internship columns read flow clipboard',true],
   swing:['Swing Check','One swing or two? Compare periods in sensor logs and video tracks. Inspect each interval and mark gaps.','physics lab pendulum oscillation swing period csv data phyphox gyroscope accelerometer acceleration tracker video time gaps cycles frequency',true],
   meter:['Dorm Power','Splitting prepaid electricity after a move? Check who covered each stay and who keeps the remaining credit.','campus dorm electricity bills electric meter utilities roommates balance reading split top-ups refund move out air conditioning power kwh',true],
   duplex:['Duplex Check','Match scans of fronts and backs by sheet. Check duplicates and insert a missing side before merging the PDF.','duplex scanning interleave rescan reverse missing back blank order sheet assignment',true],
   hours:['Office Hours','Can I step away for 15 minutes? Compare waits, group tickets by consent and project numbers only.','queue office hours help TA line desk call away return hours grouping opt in',true],
   split:['Split Check','Are the same subjects in training and validation? Trace shared sources, regroup rows and keep test data fixed.','dataset train test split leakage group stratification model audit machine learning',true],
   mend:['Lecture Patch','Align two recordings, listen and patch a missing sentence from a backup. Keep the original timeline.','lecture patch dropout restore audio drift wave microphone sync missing sentence recording WAV',true],
   lines:['Line Labels','Label each line, mark gaps and check a chart in black ink. Download SVG, PNG or a figure with tables.','direct labels legend series multiple curves line chart grayscale gaps labels print black and white SVG',true],
   notice:['Notice Diff','See what changed in two announcements. Check dates, links and same-name files. Save reviewed actions.','course news compare notices updated deadline room diff changed files identical copy text links reordering',true],
   copycheck:['Copy Check','Compare folders or SHA-256 lists. Find changed, renamed and missing files, then pack just the missing paths.','backup transfer USB SHA256SUMS manifest checksum directories copies duplicate moved',true],
   backrow:['Back Row','Check your slides from the last seat. Find small text, select a chart detail and export close-up pages.','readability fonts classroom projection PDF slide deck label back seat projector audience display zoom',true],
   loop:['Loop Cards','Follow answers from card to card. Make a classroom loop, print stations and check for misplaced strips.','quiz activity classroom game circuit scavenger hunt print cards trail station answers',true],
   quote:['Quote Check','Match draft quotes to source PDFs. Inspect changed numbers, omitted words and page labels.','quotation citations direct quote verify source references page number compare omitted ellipsis hyphen',true],
   shelf:['README Check','Check local paths, images and headings against a project folder or ZIP. Save a corrected copy.','github git markdown relative links file case screenshots submit capstone assignment repository missing untracked',true],
   rally:['Doubles Queue','Call four when a court opens. Track partners, breaks, scores and waiting time.','badminton tennis pickleball doubles partners queue rotation courts waiting lineup sports club',true]
 };

 const available=slug=>!!cards[slug]?.[3];
 const artwork={
   '课程通知':'Course news','周五 16:30':'Fri 16:30','林':'M','夏':'A','周':'J','许':'S','换班 ↔':'Swap ↔',
   '第 3–4 页':'pp. 3–4','核对名单':'Roster','5 人分摊':'5 people','一':'M','二':'T','三':'W','四':'T','五':'F',
   '学分':'Credits','总评目标':'Target','甲':'A','乙':'B'
 };
 const staticText={
   '.lead h1':'Student tools',
   '.lead p':'Try a sample in your browser. No account needed.',
   '#buildSet':'Build a kit','#downloadAll':'Get ZIP ↓','#setTitle':'Build a kit',
   '#editSet':'Edit kit','#kitCode':'Make QR card','#copySet':'Copy kit link','#previewSet':'Preview','#shareSet':'Create & copy link',
   '#custom>p':'Pick up to eight tools. Save an offline ZIP or share a link with just their IDs.',
   '#clearSet':'Clear','.set-lists>div:last-child>h3':'All tools',
   '#quickName':'Try a demo','#nextDemo':'More demos','#expand':'Search all tools',
   '.empty h2':'No matching tools','#unfilter':'Show all tools',
   '.about h2':'Your files stay on your device',
   '.about p':'Your browser processes the files. Check what you share. On a shared computer, clear any saved drafts and remove downloads afterwards.',
   '.reach h2':'What should we build next?',
   '.reach p':'Tell us about a task you do by hand. Omit real names, student IDs and schools.',
   '.reach .actions a:first-child':'Suggest a tool ↗','.reach .actions a:last-child':'☆ Star on GitHub',
   'footer a:first-child':'Offline kit','footer a:last-of-type':'Feedback'
 };
 const accessible={
   '.finder':'Find a tool','#find':'Search tools','#categories':'Filter by use',
   '.tools':'Student tools','#presets':'Start with a preset','#closeSet':'Close'
 };
 function controls(packed){
   const entries=[];
   const $=s=>document.querySelector(s);
   const capture=(node,key,value)=>entries.push([node,key,node[key],value]);
   for(const [selector,t] of Object.entries(staticText))capture($(selector),'textContent',t);
   if($('#zipSet'))capture($('#zipSet'),'textContent','Get this kit ↓');
   if($('#saveSet'))capture($('#saveSet'),'textContent','Pack selected');
   for(const [selector,t] of Object.entries(accessible))capture($(selector),'ariaLabel',t);
   capture($('.set-lists h3').firstChild,'textContent','Selected ');
   capture($('footer span').lastChild,'textContent','Processed on this device');
   capture($('#find'),'placeholder','Try “Where can I study?”');
   capture($('#badSet'),'textContent','This kit could not be loaded. Showing all tools. Update the offline ZIP if a tool is missing.');
   for(const node of document.querySelectorAll('.art *')){
     if(!node.childElementCount&&Object.hasOwn(artwork,node.textContent))capture(node,'textContent',artwork[node.textContent]);
   }
   const initial=document.title;
   return en=>{
     for(const [node,key,cn,eng] of entries)node[key]=en?eng:cn;
     document.documentElement.lang=en?'en':'zh-CN';
     document.title=en?'CampusKit · Student tools':initial;
     if(packed&&en)$('.lead p').textContent='Offline kit. Sharing links and visiting GitHub need a connection.';
   };
 }
 return {cards,available,controls};
})();
if(typeof module!=='undefined')module.exports=CampusEnglish;
