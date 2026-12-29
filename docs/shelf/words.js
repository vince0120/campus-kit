'use strict';
const ShelfWords=(({t})=>{
 const statuses={
   ok:['可定位','Located','找到了对应的本地路径。请再看一眼内容是否就是你想引用的。','This path exists. Make sure it leads to the intended content.'],
   case:['大小写不同','Case differs','逐字核对文件名和扩展名。换一台电脑，大小写不同可能就打不开了。','Check the case of the name and extension. A different machine may treat them as distinct.'],
   moved:['同名文件','Same name','原位置没有这个文件。请确认同名文件的内容，再选择新地址。','The original path is missing. Check the contents before choosing a file with the same name.'],
   missing:['缺少文件','Missing file','没找到这个路径或同名文件。先确认提交包里没有漏文件。如果改过名字，可以手动搜索。','No match by path or file name. Include a missing file in the submission or look for its new name.'],
   anchor:['章节不存在','Section missing','文件存在，井号后的章节没找到。请从这份文档的实际标题中选择。','The file is here. Choose the intended heading from the document.'],
   duplicate:['锚点重名','Duplicate anchor','多个位置共用这个标识。请手动给不同章节取不同的名字。','Several anchors share this name. Give them distinct IDs in the original.'],
   trailing:['末尾多了斜杠','Extra slash','文件路径末尾有斜杠，请核对文件和目录。','The file path ends with a slash. Check whether a directory was intended.'],
   space:['地址含空格','Unescaped space','这个地址在 Markdown 中可能被拆开。建议用 %20 表示空格。','The destination may be parsed as plain text. Use %20 for spaces.'],
   slashes:['反斜杠','Backslash','Markdown 路径用正斜杠分隔。','Use forward slashes in a Markdown path.'],
   untracked:['清单里没有','Off the list','项目里能找到。请核对 Git 清单、文件名大小写和忽略规则，确认文件适合公开后再加入。','Found locally but absent from the list. Review the index, case, ignore rules and privacy before adding it.'],
   external:['外部地址','External','跳过网址和邮件地址，全程没有联网访问这些目标。可在确认目标可信后自行核对。','Web links and email addresses stay offline here. Check trusted destinations separately.'],
   partial:['部分未查','Partly checked','路径可以定位。目标章节或查询参数未验证，例如 PDF 页码、非 Markdown 文件或超出读取范围的文档。','Path found. The fragment or query is unverified, for example a PDF page, a non-Markdown file or a document over the reading limit.'],
   machine:['本机地址','Local drive','其他人可能打不开电脑上的绝对路径。把合适的附件放入项目，改用相对地址。','A path on your machine may fail elsewhere. Include the intended file in the project and link it relatively.'],
   scheme:['其他协议','Other scheme','不访问或修改这个协议的内容。请检查原文。','This protocol was neither opened nor changed. Check the original.'],
   escapeRoot:['超出根目录','Outside root','路径向上越过项目根目录。检查 ../ 的层数或切换 ZIP 根目录。','The link crosses above the project root. Count the ../ segments or adjust the ZIP root.'],
   escape:['检查转义','Check encoding','路径有无效转义或隐藏字符。先检查百分号和路径分隔符。','Check percent encoding, hidden characters and separators.'],
   empty:['空地址','Empty target','这个位置没有地址，请在原文补上。','Add a destination in the source.'],
   undefined:['未见定义','No definition','引用标签没有对应的地址定义，请核对拼写和方括号。','Check the label and add its reference definition.'],
   syntax:['检查语法','Check syntax','无法确定地址的起止位置，请检查空格、括号和换行。','Check spaces, parentheses and line breaks in the source.'],
   format:['请核对图片','Check image','图片地址可能指向目录或其他文件类型。请检查名字和格式。','The image may point to a directory or a different file type. Check its name and format.']
 };
 const status=(k,body=false)=>{const v=statuses[k];return body?t(v[2],v[3]):t(v[0],v[1]);};
 const channel=k=>({check:t('待查','Check'),ok:t('找到','Found'),skip:t('未查','Skipped')})[k];
 const ln=n=>t('第 '+n+' 行','Line '+n);
 const count=n=>t(n+' 处',n+' '+(n===1?'edit':'edits'));
 return {status,channel,ln,count};
})(ShelfUI);
