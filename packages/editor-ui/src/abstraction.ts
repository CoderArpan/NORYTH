import type { EditorSettings, LanguageId } from "@noryth/shared-types";

export interface EditorCursor {
  line: number;
  column: number;
}

/**
 * Engine-agnostic editor surface contract.
 * CodeMirror 6 implements this today; alternative engines can replace it
 * without changing tabs, workspace state, or persistence logic.
 */
export interface NorythEditorProps {
  documentId: string;
  value: string;
  language: LanguageId;
  settings: EditorSettings;
  onChange: (nextValue: string) => void;
  onCursorChange?: (cursor: EditorCursor) => void;
  onSave?: () => void;
}
