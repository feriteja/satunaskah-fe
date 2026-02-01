"use client";

import { forwardRef, useEffect, useLayoutEffect, useRef } from "react";

type EditorProps = {
  readOnly?: boolean;
  defaultValue?: any;
  onTextChange?: (...args: any[]) => void;
  onSelectionChange?: (...args: any[]) => void;
};

// Editor is an uncontrolled React component
const Editor = forwardRef<any | null, EditorProps>(
  (
    { readOnly = false, defaultValue, onTextChange, onSelectionChange },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const quillRef = useRef<any | null>(null);

    const defaultValueRef = useRef(defaultValue);
    const onTextChangeRef = useRef(onTextChange);
    const onSelectionChangeRef = useRef(onSelectionChange);
    const readOnlyRef = useRef(readOnly);

    // Keep latest callbacks without re-registering listeners
    useLayoutEffect(() => {
      onTextChangeRef.current = onTextChange;
      onSelectionChangeRef.current = onSelectionChange;
      readOnlyRef.current = readOnly;
    }, [onTextChange, onSelectionChange, readOnly]);

    // Init Quill ONCE
    useEffect(() => {
      let ignore = false;
      const container = containerRef.current;
      if (!container) return;

      let quillInstance: any | null = null;
      let QuillClass: any = null;
      let textChangeHandler: any = null;
      let selectionChangeHandler: any = null;

      const initQuill = async () => {
        try {
          await import("quill/dist/quill.snow.css");
          const { default: Quill } = await import("quill");
          if (ignore || !container) return;
          QuillClass = Quill;

          // Register custom "comment" format
          try {
            const Parchment = Quill.import("parchment");
            const ClassAttributor = Parchment.ClassAttributor;
            const CommentAttribute = new ClassAttributor("comment", "comment", {
              scope: Parchment.Scope.INLINE,
            });
            Quill.register({ "formats/comment": CommentAttribute }, true);
          } catch (e) {
            console.warn("Failed to register comment format:", e);
          }

          const editorEl = document.createElement("div");
          container.appendChild(editorEl);

          const quill = new Quill(editorEl, {
            theme: "snow",
            readOnly: readOnlyRef.current,
          });

          quillInstance = quill;
          quillRef.current = quill;

          // expose quill instance via ref
          if (typeof ref === "function") {
            ref(quill);
          } else if (ref) {
            ref.current = quill;
          }

          if (defaultValueRef.current) {
            quill.setContents(defaultValueRef.current);
          }

          textChangeHandler = (...args: any[]) =>
            onTextChangeRef.current?.(...args);
          selectionChangeHandler = (...args: any[]) =>
            onSelectionChangeRef.current?.(...args);

          quill.on(Quill.events.TEXT_CHANGE, textChangeHandler);
          quill.on(Quill.events.SELECTION_CHANGE, selectionChangeHandler);
        } catch (error) {
          console.error("Failed to initialize Quill:", error);
        }
      };

      initQuill();

      return () => {
        ignore = true;
        if (quillInstance && QuillClass) {
          if (textChangeHandler)
            quillInstance.off(QuillClass.events.TEXT_CHANGE, textChangeHandler);
          if (selectionChangeHandler)
            quillInstance.off(
              QuillClass.events.SELECTION_CHANGE,
              selectionChangeHandler,
            );
        }
        quillRef.current = null;

        if (typeof ref === "function") {
          ref(null);
        } else if (ref) {
          ref.current = null;
        }

        container.innerHTML = "";
      };
    }, []);

    // Toggle readOnly AFTER quill exists
    useEffect(() => {
      quillRef.current?.enable(!readOnly);
    }, [readOnly]);

    return <div ref={containerRef} className="h-full" />;
  },
);

Editor.displayName = "Editor";

export default Editor;
