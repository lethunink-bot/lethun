import { useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import { Extension, Mark } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import Image from '@tiptap/extension-image';
import { countWords } from './model.js';
import { api, fileUrl } from './api.js';
import { prepareImage } from './images.js';

/* Each paragraph gets dir="auto" so English, Dhivehi and Arabic lines
   each flow the right way. Toolbar can force LTR or RTL. */
const Direction = Extension.create({
  name: 'direction',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading', 'blockquote', 'listItem', 'bulletList', 'orderedList'],
        attributes: {
          dir: {
            default: 'auto',
            parseHTML: (el) => el.getAttribute('dir') || 'auto',
            renderHTML: (attrs) => ({ dir: attrs.dir || 'auto' }),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setDir:
        (dir) =>
        ({ tr, state, dispatch }) => {
          const { from, to } = state.selection;
          state.doc.nodesBetween(from, to, (node, pos) => {
            if (['paragraph', 'heading', 'blockquote', 'listItem'].includes(node.type.name)) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, dir });
            }
          });
          if (dispatch) dispatch(tr);
          return true;
        },
    };
  },
});

/* A highlighted stretch of text that a comment is attached to */
export const CommentMark = Mark.create({
  name: 'comment',
  inclusive: false,
  excludes: '',
  addAttributes() {
    return {
      cid: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-c'),
        renderHTML: (attrs) => ({ 'data-c': attrs.cid }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-c]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', { ...HTMLAttributes, class: 'cmt' }, 0];
  },
});

/* Stored images keep their storage path in data-path so the src works after login */
const StoredImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-path': { default: null },
    };
  },
});

function Btn({ on, active, title, children, disabled }) {
  return (
    <button
      type="button"
      className={'tb' + (active ? ' on' : '')}
      title={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={on}
    >
      {children}
    </button>
  );
}

export default function Editor({
  html, onChange, placeholder, direction = 'ltr', font, size, lineHeight, compact = false,
  bookId, autofocus = false, className = '', onReady, onComment, onAI,
}) {
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const lastOut = useRef(html || '');
  const fileRef = useRef(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Underline,
      Highlight,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder: placeholder || 'Start writing…' }),
      Direction,
      CommentMark,
      ...(compact ? [] : [StoredImage.configure({ inline: false })]),
    ],
    content: html || '',
    autofocus: autofocus ? 'end' : false,
    editorProps: { attributes: { dir: direction, spellcheck: 'true' } },
    onUpdate: ({ editor }) => {
      const out = editor.isEmpty ? '' : editor.getHTML();
      lastOut.current = out;
      changeRef.current?.(out, countWords(editor.getText({ blockSeparator: ' ' })));
    },
  });

  // text changed somewhere else (a teammate, a restored version, an accepted suggestion)
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const incoming = html || '';
    if (incoming === lastOut.current) return;
    const current = editor.isEmpty ? '' : editor.getHTML();
    if (incoming === current) {
      lastOut.current = incoming;
      return;
    }
    const { from, to } = editor.state.selection;
    lastOut.current = incoming;
    editor.commands.setContent(incoming, false);
    const max = editor.state.doc.content.size;
    try {
      editor.commands.setTextSelection({ from: Math.min(from, max), to: Math.min(to, max) });
    } catch {}
  }, [editor, html]);

  useEffect(() => {
    if (editor) onReady?.(editor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  useEffect(() => {
    if (editor) editor.setOptions({ editorProps: { attributes: { dir: direction, spellcheck: 'true' } } });
  }, [editor, direction]);

  if (!editor) return null;

  const addImage = async (file) => {
    if (!file) return;
    try {
      const prepared = await prepareImage(file, 2000);
      const path = await api.upload(`img/${bookId}`, prepared, { name: file.name, contentType: prepared.type });
      editor.chain().focus().setImage({ src: fileUrl(path), 'data-path': path, alt: '' }).run();
    } catch (e) {
      alert(e.message);
    }
  };

  const isRTL = direction === 'rtl';
  return (
    <div className={'editor ' + (compact ? 'compact ' : '') + className}>
      <div className="toolbar" role="toolbar" dir="ltr">
        <Btn title="Bold" on={() => editor.chain().focus().toggleBold().run()} active={editor.isActive('bold')}><b>B</b></Btn>
        <Btn title="Italic" on={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive('italic')}><i>I</i></Btn>
        <Btn title="Underline" on={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive('underline')}><u>U</u></Btn>
        <Btn title="Highlight" on={() => editor.chain().focus().toggleHighlight().run()} active={editor.isActive('highlight')}><span className="hl">H</span></Btn>
        {!compact && (
          <>
            <span className="sep" />
            <Btn title="Heading" on={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} active={editor.isActive('heading', { level: 2 })}>H2</Btn>
            <Btn title="Small heading" on={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} active={editor.isActive('heading', { level: 3 })}>H3</Btn>
            <Btn title="Quote" on={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive('blockquote')}>❝</Btn>
            <Btn title="Bullet list" on={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive('bulletList')}>•≡</Btn>
            <Btn title="Numbered list" on={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive('orderedList')}>1≡</Btn>
            <Btn title="Scene break" on={() => editor.chain().focus().setHorizontalRule().run()}>⁂</Btn>
          </>
        )}
        <span className="sep" />
        <Btn title="Align start" on={() => editor.chain().focus().setTextAlign(isRTL ? 'right' : 'left').run()} active={editor.isActive({ textAlign: isRTL ? 'right' : 'left' })}>⇤</Btn>
        <Btn title="Centre" on={() => editor.chain().focus().setTextAlign('center').run()} active={editor.isActive({ textAlign: 'center' })}>↔</Btn>
        <Btn title="Align end" on={() => editor.chain().focus().setTextAlign(isRTL ? 'left' : 'right').run()} active={editor.isActive({ textAlign: isRTL ? 'left' : 'right' })}>⇥</Btn>
        {!compact && <Btn title="Justify" on={() => editor.chain().focus().setTextAlign('justify').run()} active={editor.isActive({ textAlign: 'justify' })}>☰</Btn>}
        <span className="sep" />
        <Btn title="Text direction: automatic" on={() => editor.chain().focus().setDir('auto').run()} active={editor.isActive({ dir: 'auto' })}>A</Btn>
        <Btn title="Left to right (English)" on={() => editor.chain().focus().setDir('ltr').run()} active={editor.isActive({ dir: 'ltr' })}>LTR</Btn>
        <Btn title="Right to left (Dhivehi / Arabic)" on={() => editor.chain().focus().setDir('rtl').run()} active={editor.isActive({ dir: 'rtl' })}>RTL</Btn>
        {!compact && (
          <>
            <span className="sep" />
            <Btn title="Insert picture" on={() => fileRef.current?.click()}>▣</Btn>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { addImage(e.target.files[0]); e.target.value = ''; }} />
          </>
        )}
        {(onComment || onAI) && <span className="sep" />}
        {onComment && <Btn title="Comment on selected text" on={() => onComment(editor)}>💬</Btn>}
        {onAI && <Btn title="AI help" on={() => onAI(editor)}>✦</Btn>}
        <span className="grow" />
        <Btn title="Undo" on={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}>↶</Btn>
        <Btn title="Redo" on={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}>↷</Btn>
      </div>
      <EditorContent
        editor={editor}
        className="prose"
        dir={direction}
        style={{
          fontFamily: font ? `'${font}', var(--fallback-fonts)` : undefined,
          fontSize: size ? `${size}px` : undefined,
          lineHeight: lineHeight || undefined,
        }}
      />
    </div>
  );
}
