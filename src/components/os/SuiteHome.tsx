import { ProjectsLink } from './ProjectsLink';
import { SuiteAppMarks } from './SuiteAppMarks';
import { WorkspaceFolderFace } from '../../tools/WorkspaceFolderFace';
import { workspaceFolders } from '../../tools/tools';
import type { AppId, RectSnapshot } from '../../types/os';
import { SuiteGarden } from './SuiteGarden';

interface Props {
  reduced: boolean;
  running: ReadonlySet<AppId>;
  onOpenVault: () => void;
  onLaunchGarden: (id: AppId, origin: RectSnapshot | null) => void;
}

export function SuiteHome({ reduced, running, onOpenVault, onLaunchGarden }: Props) {
  return (
    <div className="suite-home">
      <section className="suite-wrap suite-hero" aria-labelledby="suite-title">
        <div className="suite-contours" aria-hidden><i /><i /><i /><i /><i /></div>
        <div className="suite-hero-copy">
          <p className="suite-wordmark"><span>cassandra</span>.suite</p>
          <h1 id="suite-title">Your space<br />to explore.</h1>
          <p className="suite-lead">Apps, ideas, and projects, all within reach.</p>
          <div className="suite-actions">
            <button type="button" className="suite-action suite-action--primary" onClick={onOpenVault}>Open Vault</button>
            <ProjectsLink className="suite-action" reduced={reduced}>Explore Projects</ProjectsLink>
          </div>
        </div>
        <SuiteGarden reduced={reduced} running={running} onLaunch={onLaunchGarden} />
      </section>

      <section className="suite-wrap suite-explore" aria-labelledby="explore-title">
        <div className="suite-explore-intro">
          <h2 id="explore-title">Inside the suite</h2>
        </div>
        <div className="suite-spaces">
          <article className="suite-space">
            <h3>Vault</h3>
            <div className="suite-space-visual"><SuiteAppMarks /></div>
            <p>The apps I use, ready to open in their own windows.</p>
            <button type="button" className="suite-action suite-space-action" onClick={onOpenVault}>Explore Vault</button>
          </article>
          <article className="suite-space">
            <h3>Projects</h3>
            <div className="suite-space-visual suite-workspace-preview" aria-label="Workspace folders">
              <div><WorkspaceFolderFace kind="projects" />{workspaceFolders.projects}</div>
              <div><WorkspaceFolderFace kind="tools" />{workspaceFolders.tools}</div>
            </div>
            <p>Browse what I’ve built and try the tools in the workspace.</p>
            <ProjectsLink className="suite-action suite-space-action" reduced={reduced}>Explore Projects</ProjectsLink>
          </article>
        </div>
      </section>

      <section className="suite-wrap suite-creator" aria-labelledby="creator-title">
        <div className="suite-creator-inner">
          <p className="suite-eyebrow">THE PERSON BEHIND THE SUITE</p>
          <h2 id="creator-title">Hey, I’m Cassandra.</h2>
          <p>My full name is Cassandra Su Karpathy, but you can call me Cassandra. I’m building Cassandra.Suite as a personal space for the apps I use, the projects I create, and the ideas I want to bring to life.</p>
          <p className="suite-signoff">Made to grow, one idea at a time.</p>
        </div>
      </section>
    </div>
  );
}
