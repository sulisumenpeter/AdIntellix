import {expect,describe,it} from 'vitest';
import { screenFeed,MAX_FEED_BYTES } from '../../src/lib/organic/discovery';
const now=new Date('2027-01-03');
const item=(title:string,url:string,date='Fri, 01 Jan 2027 12:00:00 GMT',description='Paid project to build an automation')=>'<item><title>'+title+'</title><link>'+url+'</link><pubDate>'+date+'</pubDate><description><![CDATA['+description+']]></description></item>';
const base='https://community.n8n.io/t/sample/123';
describe('organic live source screening',()=>{
 it('returns public research candidate only; no identity/contact fields',()=>{const r=screenFeed('<rss><channel>'+item('Hiring for automation project',base)+'</channel></rss>','automation',now);expect(r).toHaveLength(1);expect(r[0].sourceUrl).toBe(base);expect(Object.keys(r[0]).sort()).toEqual(['publishedAt','reason','sourceUrl','title']);});
 it('rejects stale, closed, irrelevant, seller, foreign-host and duplicates',()=>{const r=screenFeed('<rss><channel>'+item('Hiring for automation project',base)+item('Hiring for automation project',base)+item('Closed automation project',base+'4')+item('Hiring for automation project','https://evil.org/t/sample/123')+item('Hiring automation project',base+'5','Thu, 01 Oct 2026 00:00:00 GMT')+item('[For hire] Automation',base+'6')+item('Hiring photography',base+'7',undefined,'paid photo shoot')+'</channel></rss>','automation',now);expect(r).toHaveLength(1);});
 it('rejects unexpected document, external entities or oversized input',()=>{expect(screenFeed('<html>login</html>','automation',now)).toEqual([]);expect(screenFeed('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss></rss>','automation',now)).toEqual([]);expect(screenFeed('<rss>'+('x'.repeat(MAX_FEED_BYTES))+'</rss>','automation',now)).toEqual([]);});
});
