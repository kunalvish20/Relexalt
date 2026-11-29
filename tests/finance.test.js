import test from 'node:test';
import assert from 'node:assert/strict';
import {toPaise,fee,summarize,canAdd,canEdit,normalizeLogin} from '../src/finance.js';
test('currency parsing is exact in paise',()=>{assert.equal(toPaise('123.45'),12345);assert.equal(toPaise('0.01'),1);for(const v of ['0','-1','abc','2.001','1e3','9999999999.999'])assert.throws(()=>toPaise(v))});
test('commission uses integer arithmetic and half-up rounding',()=>{assert.equal(fee(5000000,300),150000);assert.equal(fee(50,100),1);assert.equal(fee(999999999999,10000),999999999999)});
test('manual ledger excludes pending and void and deducts gross payout once',()=>{assert.deepEqual(summarize([{kind:'payin',amount_paise:5000000,status:'recorded'},{kind:'payout',amount_paise:2000000,commission_bps:300,status:'recorded'},{kind:'payin',amount_paise:999,status:'pending'},{kind:'payout',amount_paise:999,status:'void'}]),{in:5000000,out:2000000,fee:60000,net:1940000,balance:3000000,inCount:1,outCount:1})});
test('UI permissions and login aliases',()=>{assert.equal(normalizeLogin(' Principal '),'princial');assert.equal(normalizeLogin('Teacher'),'teacher');assert.equal(canEdit('principal'),true);assert.equal(canEdit('teacher'),false);assert.equal(canAdd('teacher','payin'),true);assert.equal(canAdd('teacher','payout'),false);assert.equal(canAdd('student','payin'),false);assert.equal(canAdd('student','payout'),false)});
