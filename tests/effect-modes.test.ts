import assert from 'node:assert/strict';
import test from 'node:test';
import { generateEffectStyles } from '../src/generators/styles';
import type { ReconciliationContext } from '../src/utils/variables';

test('Free effects work with one Figma mode; Pro upgrade reuses IDs and Free preserves Dark', () => {
  const previous = (globalThis as any).figma;
  let allowDark=false, adds=0;
  const collection:any={name:'DD / Effects',modes:[{modeId:'light',name:'Mode 1'}],renameMode(id:string,name:string){this.modes.find((m:any)=>m.modeId===id).name=name;},addMode(name:string){adds++;if(!allowDark)throw new Error('in addMode: Limited to 1 modes only');this.modes.push({modeId:'dark',name});return 'dark';}};
  const context:ReconciliationContext={collections:new Map(),variables:new Map(),textStyles:new Map(),effectStyles:new Map()};
  (globalThis as any).figma={variables:{createVariableCollection:()=>collection,createVariable:(name:string,_collection:any,resolvedType:string)=>({name,resolvedType,valuesByMode:{} as any,setValueForMode(id:string,value:any){assert.ok(id);this.valuesByMode[id]=value;},setVariableCodeSyntax(){}}),setBoundVariableForEffect:(effect:any)=>effect},createEffectStyle:()=>({setPluginData(){}})};
  try {
    const count=generateEffectStyles(context,false);
    assert.ok(count>0);assert.equal(adds,0);assert.equal(collection.modes.length,1);
    const variables=[...context.variables.get('05 · Effects')!.values()];
    assert.ok(variables.every(v=>Object.keys(v.valuesByMode).join()==='light'));
    allowDark=true;generateEffectStyles(context,true);assert.equal(adds,1);
    assert.deepEqual([...context.variables.get('05 · Effects')!.values()],variables);
    const darkValues=variables.map(v=>v.valuesByMode.dark);
    generateEffectStyles(context,false);
    assert.equal(collection.modes.length,2);assert.deepEqual(variables.map(v=>v.valuesByMode.dark),darkValues);
  } finally {(globalThis as any).figma=previous;}
});
