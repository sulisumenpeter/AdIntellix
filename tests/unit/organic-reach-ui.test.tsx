import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe,it,expect,vi } from 'vitest';
import OrganicReach from '../../src/app/dashboard/organic-reach/organic-reach';

describe('organic pilot UI',()=>{
 it('creates an owner-scoped draft, approves without posting, and preserves it after reload',async()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  const host=document.createElement('div');document.body.appendChild(host);
  const key='adintellix-organic-v1:fixture-owner';localStorage.removeItem(key);
  let root=createRoot(host);
  try{
   await act(async()=>{root.render(<OrganicReach storageScope="fixture-owner"/>);});
   await act(async()=>{await new Promise(resolve=>setTimeout(resolve,15));});
   expect(host.textContent).toContain('Organic Reach');
   expect(host.textContent).toContain('Needs verified request');
   const button=[...host.querySelectorAll('button')].find(b=>b.textContent==='Create advert'&&!b.disabled)!;
   expect(button).toBeTruthy();
   await act(async()=>{button.click()});
   expect(host.textContent).toContain('Draft created.');
   const approve=[...host.querySelectorAll('button')].find(b=>b.textContent==='Approve draft locally')!;
   await act(async()=>{approve.click()});
   expect(host.querySelector('input[aria-label="Publication evidence URL"]')).not.toBeNull();
   expect(JSON.parse(localStorage.getItem(key)!).drafts[0].status).toBe('approved');
   await act(async()=>root.unmount());root=createRoot(host);
   await act(async()=>{root.render(<OrganicReach storageScope="fixture-owner"/>);});
   await act(async()=>{await new Promise(resolve=>setTimeout(resolve,15));});
   expect(host.querySelector('input[aria-label="Publication evidence URL"]')).not.toBeNull();
   expect(host.textContent).not.toContain('owner reported published');
  }finally{await act(async()=>root.unmount());host.remove();localStorage.removeItem(key);vi.unstubAllGlobals();}
 });
});
