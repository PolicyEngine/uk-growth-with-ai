import Icon from '@/components/ab/Icon.jsx';
import IconText from '@/tabs/method/IconText.jsx';
import { SectionHeading } from '@/components/ui/Card.jsx';
import { iconFor } from '@/lib/concepts.js';

// Who else tracks AI and the economy (Vahid, 12 Dec: "link enough famous
// reports: Anthropic, Windfall Trust, Stanford's AI lab and others"). Each
// link was opened on 12 Dec 2026 and its page title checked. One line each
// on what it measures; no figures are quoted from them, so none can go
// stale here.
export const WIDER = [
  { id: 'anthropic-index', who: 'Anthropic', title: 'The Anthropic Economic Index', url: 'https://www.anthropic.com/economic-index', line: 'Which tasks people use Claude for, by occupation and country, from anonymised conversations' },
  { id: 'anthropic-uneven', who: 'Anthropic', title: 'Economic Index: uneven AI adoption', url: 'https://www.anthropic.com/research/anthropic-economic-index-september-2025-report', line: 'How AI use differs across countries, US states and firms' },
  { id: 'stanford-index', who: 'Stanford HAI', title: 'The AI Index Report, latest edition', url: 'https://hai.stanford.edu/ai-index/2026-ai-index-report', line: 'The yearly record of AI research, investment, adoption and policy' },
  { id: 'windfall', who: 'Windfall Trust', title: 'Windfall Trust', url: 'https://www.windfalltrust.org', line: 'Policy research on preparing governments and institutions for AI-driven economic disruption' },
  { id: 'epoch', who: 'Epoch AI', title: 'Data on the trajectory of AI', url: 'https://epoch.ai/data', line: 'Compute, training cost and model capability over time' },
  { id: 'imf-sdn', who: 'IMF', title: 'Gen-AI: artificial intelligence and the future of work', url: 'https://www.imf.org/en/Publications/Staff-Discussion-Notes/Issues/2024/01/14/Gen-AI-Artificial-Intelligence-and-the-Future-of-Work-542379', line: 'Exposure of jobs to AI across advanced and emerging economies' },
  { id: 'oecd-g7', who: 'OECD', title: 'Macroeconomic productivity gains from AI in G7 economies', url: 'https://www.oecd.org/en/publications/macroeconomic-productivity-gains-from-artificial-intelligence-in-g7-economies_a5319ab5-en.html', line: 'Productivity gains from AI by country, the UK included' },
  { id: 'uk-plan', who: 'UK Government', title: 'AI Opportunities Action Plan', url: 'https://www.gov.uk/government/publications/ai-opportunities-action-plan', line: 'The government’s plan for AI adoption across the economy and public services' },
];

export default function WiderReading() {
  return (
    <section className="mx-wider" aria-labelledby="wider-reading-h">
      <SectionHeading id="wider-reading" icon={iconFor('external')} title={<span id="wider-reading-h">Who else tracks AI and the economy</span>}>
        <IconText icon="source">Trackers and reports from outside PolicyEngine, for readers who want more.</IconText>
      </SectionHeading>
      <ul className="mx-wider-grid">
        {WIDER.map((w) => (
          <li key={w.id} className="mx-wider-card" id={`wider-${w.id}`}>
            <span className="mx-wider-who">{w.who}</span>
            <a className="mx-wider-title" href={w.url} target="_blank" rel="noreferrer">
              <span>{w.title}</span>
              <Icon name={iconFor('external')} size={14} />
            </a>
            <p className="mx-wider-line">{w.line}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
