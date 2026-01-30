"use client";

import Quill from "quill";
import "quill/dist/quill.snow.css";
import { forwardRef, useEffect, useLayoutEffect, useRef } from "react";

type EditorProps = {
  readOnly?: boolean;
  defaultValue?: any;
  onTextChange?: (...args: any[]) => void;
  onSelectionChange?: (...args: any[]) => void;
};

// Editor is an uncontrolled React component
const Editor = forwardRef<Quill | null, EditorProps>(
  (
    { readOnly = false, defaultValue, onTextChange, onSelectionChange },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const quillRef = useRef<Quill | null>(null);

    const defaultValueRef = useRef(defaultValue);
    const onTextChangeRef = useRef(onTextChange);
    const onSelectionChangeRef = useRef(onSelectionChange);

    // Keep latest callbacks without re-registering listeners
    useLayoutEffect(() => {
      onTextChangeRef.current = onTextChange;
      onSelectionChangeRef.current = onSelectionChange;
    }, [onTextChange, onSelectionChange]);

    // Init Quill ONCE
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const editorEl = document.createElement("div");
      container.appendChild(editorEl);

      const quill = new Quill(editorEl, {
        theme: "snow",
        readOnly,
      });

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

      quill.on(Quill.events.TEXT_CHANGE, (...args) => {
        onTextChangeRef.current?.(...args);
      });

      quill.on(Quill.events.SELECTION_CHANGE, (...args) => {
        onSelectionChangeRef.current?.(...args);
      });

      return () => {
        quill.off(Quill.events.TEXT_CHANGE);
        quill.off(Quill.events.SELECTION_CHANGE);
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
