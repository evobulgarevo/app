"use client";

// Short guide to the app, shown inside each view.

export function InternalIntro() {
  return (
    <div className="intro">
      <h1 className="page-title">Introduction</h1>
      <p className="lead-text">
        BOFFO_ tracks a product from request to delivery, in one place. Everything is built from three levels of work and
        supported by documents.
      </p>

      <section className="intro-block">
        <h3 className="block-title">The work</h3>
        <dl className="intro-list">
          <div>
            <dt>Epic</dt>
            <dd>A feature or outcome. It has a planned quarter, a public summary, and the progress requesters can see.</dd>
          </div>
          <div>
            <dt>Issue</dt>
            <dd>A piece of work under an epic. Issues are the tasks requesters see when their request is planned.</dd>
          </div>
          <div>
            <dt>Subtask</dt>
            <dd>A step inside an issue, for the people doing the build.</dd>
          </div>
        </dl>
      </section>

      <section className="intro-block">
        <h3 className="block-title">Where to go</h3>
        <dl className="intro-list">
          <div>
            <dt>Work</dt>
            <dd>Create and edit epics, issues, and subtasks. Attach PRDs and notes, and discuss each item.</dd>
          </div>
          <div>
            <dt>Roadmap</dt>
            <dd>Plan epics by quarter. Drag an epic to a quarter.</dd>
          </div>
          <div>
            <dt>Board</dt>
            <dd>Move issues and subtasks through the columns. Up to 7 columns.</dd>
          </div>
          <div>
            <dt>Requests</dt>
            <dd>Triage incoming requests. Link them to an epic, set status, and post a public update.</dd>
          </div>
          <div>
            <dt>Docs</dt>
            <dd>PRDs, notes, and documents. Link them to an epic or issue.</dd>
          </div>
          <div>
            <dt>Activity</dt>
            <dd>What changed recently, across work, docs, and requests.</dd>
          </div>
        </dl>
      </section>

      <section className="intro-block">
        <h3 className="block-title">Visibility</h3>
        <p className="request-text">
          Descriptions, internal notes, and discussion are internal only. An epic becomes visible to requesters when you tick
          &ldquo;Show this epic&rdquo; in its details. Requesters then see the epic&rsquo;s quarter, progress, and public issues.
          Use the Requester view link in the menu to check what a requester sees.
        </p>
      </section>
    </div>
  );
}

export function RequesterIntro() {
  return (
    <div className="intro">
      <h1 className="page-title">Introduction</h1>
      <p className="lead-text">
        Use this space to request what you need and follow it through to delivery.
      </p>

      <section className="intro-block">
        <h3 className="block-title">How it works</h3>
        <ol className="intro-steps">
          <li>
            <strong>Submit a request.</strong> Describe the problem and who it affects.
          </li>
          <li>
            <strong>We review it.</strong> The status moves from Submitted to Under review.
          </li>
          <li>
            <strong>It gets planned.</strong> You see the quarter it is planned for, and the tasks that must finish first.
          </li>
          <li>
            <strong>It gets built.</strong> Progress updates appear on your request.
          </li>
          <li>
            <strong>Done.</strong> Or we tell you why it was declined.
          </li>
        </ol>
      </section>

      <section className="intro-block">
        <h3 className="block-title">What you can see</h3>
        <p className="request-text">
          Your own requests, their status, the quarter they are planned for, the latest update, and the public tasks that
          must be completed first. Internal notes and other people&rsquo;s requests are not shown.
        </p>
      </section>
    </div>
  );
}
