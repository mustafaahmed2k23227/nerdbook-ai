import Editor, {
  loader,
} from "@monaco-editor/react";

import * as monaco from
  "monaco-editor/esm/vs/editor/editor.api";

import "monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution";

import EditorWorker from
  "monaco-editor/esm/vs/editor/editor.worker?worker";


/* ==========================================
   MONACO WORKER CONFIGURATION
========================================== */

self.MonacoEnvironment = {

  getWorker: () => new EditorWorker(),

};


/* ==========================================
   LOCAL MONACO CONFIGURATION
========================================== */

loader.config({

  monaco,

});


export default Editor;