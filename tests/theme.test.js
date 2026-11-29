import test from 'node:test';
import assert from 'node:assert/strict';
import {colors,getTheme,applyTheme} from '../src/theme.js';
function storage(initial={}){const m=new Map(Object.entries(initial));return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))}}
test('appearance migration preserves previous color choice',()=>{globalThis.localStorage=storage({'paydesk-theme':'dark','paydesk-color':'#287bff'});assert.deepEqual(getTheme(),{mode:'dark',color:colors[2][1]})});
test('invalid stored preferences fall back to safe defaults',()=>{globalThis.localStorage=storage({'paydesk-theme':'invalid','paydesk-color':'invalid'});assert.deepEqual(getTheme(),{mode:'light',color:colors[0][1]})});
test('theme stores valid accent and sets light and dark variants',()=>{globalThis.localStorage=storage();const vars=new Map();globalThis.document={documentElement:{dataset:{},style:{setProperty:(k,v)=>vars.set(k,v)}}};applyTheme('dark',colors[4][1]);assert.equal(document.documentElement.dataset.theme,'dark');assert.equal(vars.get('--brand-light'),colors[4][1]);assert.equal(vars.get('--brand-dark'),colors[4][2]);assert.deepEqual(getTheme(),{mode:'dark',color:colors[4][1]})});
