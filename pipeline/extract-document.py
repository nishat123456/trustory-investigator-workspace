"""Extract DOCX paragraph text without running document macros or external links."""
import sys
import zipfile
from xml.etree import ElementTree

with zipfile.ZipFile(sys.argv[1]) as document:
    info = document.getinfo('word/document.xml')
    if info.file_size > 5_000_000:
        raise ValueError('Document XML exceeds extraction limit')
    root = ElementTree.fromstring(document.read(info))
    namespace = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    for paragraph in root.findall('.//w:p', namespace):
        text = ''.join(node.text or '' for node in paragraph.findall('.//w:t', namespace))
        if text.strip():
            print(text)
            print()
