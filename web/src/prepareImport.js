import {unpackGame} from './designArchive.js'
import {readSave} from './saves.js'

// Validate the migrated town but store the original format. Writing a
// migrated object here would turn its typed terrain arrays into objects.
export async function prepareImport(file,privateGame=false){
 const text=/\.zip$/i.test(file.name)?unpackGame(new Uint8Array(await file.arrayBuffer())):await file.text()
 const game=readSave(text)
 const imported=JSON.parse(text)
 const requested=imported.cloudResumeCamp
 const resumeCamp=privateGame&&game.camps.length?(Number.isSafeInteger(requested)&&requested>=0&&requested<game.camps.length?requested:0):null
 delete imported.cloudResumeCamp
 for(const c of imported.camps){if(!privateGame)delete c.cloudId;delete c.broadcast}
 return {day:game.day,names:game.camps.map(c=>c.name),text:JSON.stringify(imported),resumeCamp}
}
