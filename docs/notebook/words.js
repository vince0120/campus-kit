'use strict';
const BookWords=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,eng)=>en?eng:zh;

 const cell=n=>t('单元 '+n,'Cell '+n);
 const ref=r=>cell(r.cell)+t(' · 第 '+r.line+' 行',' · Line '+r.line);
 const errors={
   size:['请选择非空的 .ipynb 文件，最大 16 MiB。','Choose a non-empty .ipynb up to 16 MiB.'],
   json:['需要 UTF-8 编码的 JSON 文件，请从 Jupyter 下载 .ipynb。','Expected UTF-8 JSON. Download the .ipynb from Jupyter.'],
   book:['只读 nbformat 4 的 .ipynb，1–1,000 个单元。请先用 Jupyter 检查并另存。','Use an nbformat 4 .ipynb with 1–1,000 cells. Check the file and save a new copy in Jupyter.'],
   duplicate:['JSON 含重复键。请检查并重新导出，避免覆盖内容。','Duplicate JSON keys. Re-export to avoid overwriting data.'],
   language:['当前仅能检查 Python 笔记本。','Only Python notebooks are supported.'],
   cellId:['单元标识缺失、重复或不合规。请在 Jupyter 里另存为有效版本。','An invalid, missing or duplicate cell ID was found. Save a valid copy in Jupyter.'],
   empty:['没有读到非空代码单元。','No non-empty code cells were found.'],
   complex:['内容或结构过多。请先拆分笔记本。','The notebook is too large or complex. Split it into smaller files.'],
   largeCell:['单个代码单元限 12 万字符。','A single code cell may contain at most 120,000 characters.'],
   edit:['无法确认改动范围，未生成副本。请在 Jupyter 里手动调整路径。','Unable to verify the edits. No copy generated. Adjust paths in Jupyter.'],
   conflict:['压缩包内的目标路径冲突或不兼容。请先手动修改代码。','Conflicting or unsupported path inside the ZIP. Edit the code first.'],
   format:['所选文件须与原路径扩展名一致。','Choose the same file extension as the original path.'],
   dataSize:['附件不能为空，全部附件合计最多 128 MiB。','Choose non-empty files totalling up to 128 MiB.'],
   many:['一次最多 120 个附件。','Up to 120 input files in one pack.'],
   verify:['复查未通过，没有生成副本。请重新选入文件。','Verification failed. No copy was generated. Choose your files again.'],
   none:['找不到新的唯一同名项。请在对应行单独指定文件。','No new unique filename matches. Choose a file for each row.'],
   generic:['无法完成，请确认文件未被移动并检查支持范围。','Could not finish. Check that the files are accessible and supported.']
 };
 const reason=e=>t(...(Object.hasOwn(errors,e?.code)?errors[e.code]:errors.generic));
 const warnings={
   unrun:['未记录运行','No run recorded'],gap:['编号跳过','Counter gap'],order:['编号回退或重复','Out of order or repeated'],
   error:['含报错输出','Saved error'],magic:['含 IPython 或终端语法，已跳过此单元','Magic or shell syntax, cell skipped'],
   inline:['忽略了行内绘图指令','Ignored inline plotting directive'],parse:['无法完整解析，已跳过此单元','Parse error, cell skipped'],
   dynamic:['路径或打开模式由运行时决定','Dynamic path or mode'],cwd:['工作目录可能已改变','Possible working directory change'],
   generated:['前面可能已生成同名文件，核对生成步骤','An earlier step may create this file. Check the write step'],
   star:['通配导入，别名不确定','Wildcard import, aliases uncertain'],manual:['需要手动核对','Manual check'],
   remote:['外部地址，未访问','External address, not opened'],conflict:['目标路径冲突或过长','Conflicting or long path'],
   assumed:['缺少语言标记，按 Python 检查','No language metadata. Python assumed.']
 };
 const label=k=>t(...warnings[Object.hasOwn(warnings,k)?k:'manual']);
 function header(){
   for(const el of document.querySelectorAll('[data-en]')){
     if(el.dataset.zh===undefined)el.dataset.zh=el.textContent;
     el.textContent=t(el.dataset.zh,el.dataset.en);
   }
   $('language').textContent=t('English','中文');$('language').lang=t('en','zh-CN');
   $('help').innerHTML=icon('info')+t('使用说明','Guide');
   $('close').setAttribute('aria-label',t('关闭','Close'));
   document.documentElement.lang=t('zh-CN','en');
   document.title=$('title').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent;
   document.querySelector('footer>span').innerHTML=icon('lock',15)+t('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=t('离线下载','Offline files');links[1].textContent=t('反馈问题','Feedback');
 }
 function toggle(){
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url);}catch{}
   header();
 }

 function guide(){
   return [
    t('笔记本必须可信。按从上到下的顺序静态读取 Python 单元，既不运行代码，也不跟随任何网址或本机路径。刷新或换稿后需要重新选文件。',
      'Use a trusted notebook. We inspect Python code from top to bottom without running it, opening links or reading referenced paths. Reloading or changing notebooks clears the selected files.'),
    t('可识别 open、io.open、Path.read_text / read_bytes / open、pandas 常用读取函数、NumPy load / loadtxt / genfromtxt、PIL.Image.open、cv2.imread 等。支持简单导入别名、字符串常量和部分路径拼接。不识别所有框架、变量作用域和运行时行为。',
      'Recognizes open, io.open, Path.read_text / read_bytes / open, common pandas readers, NumPy load / loadtxt / genfromtxt, PIL.Image.open and cv2.imread. Simple imports, string constants and some path expressions are supported. Static checks do not cover all libraries, scopes or runtime behavior.'),
    t('单元从 1 开始计数，包含 Markdown。按页内顺序看运行编号。跳号可能来自重跑或删掉单元，回退或旧报错也不能单独推断执行一定失败。动态生成的数据、目录变化、额外模块、联网和权限请自己检查。',
      'Cell numbers start at 1 and include Markdown. Counter gaps can follow a rerun or a deletion. A decrease or saved error alone cannot prove failure. Verify generated data, directory changes, modules, network requirements and permissions yourself.'),
    t('允许向上引用最多 6 层目录。通过增加压缩包内的工作子目录保留这些相对路径。解压后请进入笔记本所在目录再运行。通配导入之前的常量可能被覆盖，相关候选只允许核对后单独指定。',
      'Up to six parent levels are preserved by placing the notebook in subfolders. Run from its folder after extraction. Wildcard imports can shadow earlier constants. Confirm those path candidates individually.'),
    t('每个文件先核对来源，再选入。多选仅匹配唯一同名项。按 Python 代码预期保留相对路径，只改能直接定位的本机路径字面量，代码中的其他位置不变。缺件、碰撞和不支持的引用须自行处理。不要打包不允许分享的附件。',
      'Verify each file before including it. Bulk matching accepts unique filenames. We preserve supported relative paths and edit only directly identified path literals. Handle any remaining conflicts or missing references manually. Include only files you can share.'),
    t('ZIP 只含笔记本副本和你选中的文件。清空旧输出仅重置代码单元的 outputs 和 execution_count。元数据、Markdown 附件、组件状态、代码和注释仍保留。看清课程是否要求带结果，再用新内核从头运行、保存后提交。',
      'The ZIP includes the notebook copy and selected files. Clearing resets only code outputs and execution counts. Metadata, Markdown attachments, widgets, comments and code stay. Check course requirements, restart the kernel, run all cells and save the results before submitting.'),
    t('限 nbformat 4，最多 16 MiB、1,000 个单元。每个代码单元最多 12 万字符，源码共 140 万字符。附件最多 120 个，合计 128 MiB。无法识别的读取调用可能没有提示。请选择常见数据、图片和音视频格式。',
      'Use nbformat 4 up to 16 MiB and 1,000 cells. Up to 120,000 characters per code cell and 1.4 million total source characters. Up to 120 attachments totalling 128 MiB. Some readers may go undetected. Use common data, image and media formats.')
   ].map(s=>'<p>'+s+'</p>').join('');
 }
 return {t,cell,ref,label,reason,header,toggle,guide};
})();
