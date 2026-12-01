import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const req=createRequire('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1130-87-0_26.1130.87.0_x64__3k8sg7r9htsxt/dependencies/node/package.json');
const {FileBlob,SpreadsheetFile}=await import(pathToFileURL(req.resolve('@oai/artifact-tool')).href);
const wb=await SpreadsheetFile.importXlsx(await FileBlob.load('.tmp-spreadsheet/acceptance-validation.xlsx'));
console.log((await wb.inspect({kind:'table',range:"'Nghiem thu 1'!D5:H10",include:'values,formulas',maxChars:1200,tableMaxRows:6,tableMaxCols:5})).ndjson);
const preview=await wb.render({sheetName:'Nghiem thu 1',range:'B2:H39',scale:1.3,format:'png'});
await fs.writeFile('outputs/repair-workflow-20261201/filled-validation.png',new Uint8Array(await preview.arrayBuffer()));
