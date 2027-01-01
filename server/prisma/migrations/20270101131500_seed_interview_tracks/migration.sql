BEGIN;

-- Idempotently install the five default interview tracks and their topics on deploy.
-- Existing tracks (and any customized rubrics) are left untouched.
WITH inserted_tracks AS (
    INSERT INTO "InterviewTrack" (
        "id",
        "slug",
        "name",
        "description",
        "questionGuidance",
        "evaluationGuidance",
        "sortOrder",
        "updatedAt"
    )
    VALUES
        (
            'seed_track_full_stack',
            'full-stack',
            'Full Stack',
            'Trace a feature from a browser interaction through the API to storage and back.',
            'Start with a feature the candidate shipped. Follow one request across layers and introduce a failure.',
            'Look for consistent contracts across layers and evidence that the proposed fix works end to end.',
            0,
            CURRENT_TIMESTAMP
        ),
        (
            'seed_track_ai_engineering',
            'ai-engineering',
            'AI Engineering',
            'Design a model-backed product and explain how you would measure its reliability.',
            'Ask for a concrete model choice, then introduce a retrieval error and a latency budget.',
            'Reward measurable baselines, reproducible experiments and explicit cost versus quality decisions.',
            1,
            CURRENT_TIMESTAMP
        ),
        (
            'seed_track_founder',
            'founder',
            'Founder',
            'Explain whose problem you are solving and how you would test the business.',
            'Ask for a customer story, then challenge one assumption under a limited runway.',
            'Give credit for customer evidence, clear assumptions and decisions tied to measurable outcomes.',
            2,
            CURRENT_TIMESTAMP
        ),
        (
            'seed_track_frontend',
            'frontend',
            'Frontend',
            'Build an accessible interface that stays responsive as data changes.',
            'Walk through a data-heavy screen, then ask about keyboard use and slow requests.',
            'Prioritize observable user behavior, browser mechanics and measured improvements.',
            3,
            CURRENT_TIMESTAMP
        ),
        (
            'seed_track_backend',
            'backend',
            'Backend',
            'Design a reliable service that protects data and handles growing traffic.',
            'Start with a write endpoint, then introduce concurrent requests and a failing dependency.',
            'Check data invariants, authorization boundaries and recovery under load.',
            4,
            CURRENT_TIMESTAMP
        )
    ON CONFLICT ("slug") DO NOTHING
    RETURNING "id", "slug"
)
INSERT INTO "InterviewTopic" (
    "id",
    "trackId",
    "slug",
    "name",
    "criteria",
    "weight",
    "sortOrder"
)
SELECT
    v."id",
    t."id",
    v."slug",
    v."name",
    ARRAY[v."criterion"],
    v."weight",
    v."sortOrder"
FROM inserted_tracks t
JOIN (
    VALUES
        -- full-stack (sum = 100)
        ('seed_topic_full_stack_frontend', 'full-stack', 'frontend', 'Frontend', 'Explains loading, error and recovery states.', 15, 0),
        ('seed_topic_full_stack_backend', 'full-stack', 'backend', 'Backend', 'Separates validation from business rules.', 15, 1),
        ('seed_topic_full_stack_database', 'full-stack', 'database', 'Databases', 'Connects constraints and indexes to access patterns.', 15, 2),
        ('seed_topic_full_stack_api', 'full-stack', 'api', 'API design', 'Defines the request, response and retry behavior.', 20, 3),
        ('seed_topic_full_stack_architecture', 'full-stack', 'architecture', 'Application architecture', 'Explains service boundaries and failure propagation.', 20, 4),
        ('seed_topic_full_stack_debugging', 'full-stack', 'debugging', 'Problem-solving', 'Isolates the failing layer using observable evidence.', 15, 5),

        -- ai-engineering (sum = 100)
        ('seed_topic_ai_engineering_ml', 'ai-engineering', 'ml', 'AI and ML fundamentals', 'Chooses a baseline and avoids data leakage.', 15, 0),
        ('seed_topic_ai_engineering_llms', 'ai-engineering', 'llms', 'Language models', 'Relates context limits and sampling to output quality.', 15, 1),
        ('seed_topic_ai_engineering_prompting', 'ai-engineering', 'prompting', 'Prompt engineering', 'Separates instructions from untrusted inputs.', 10, 2),
        ('seed_topic_ai_engineering_rag', 'ai-engineering', 'rag', 'Retrieval and RAG', 'Distinguishes retrieval misses from generation errors.', 20, 3),
        ('seed_topic_ai_engineering_integration', 'ai-engineering', 'integration', 'Model integration', 'Handles latency, invalid output and provider failures.', 15, 4),
        ('seed_topic_ai_engineering_evaluation', 'ai-engineering', 'evaluation', 'Evaluation and deployment', 'Defines a test set, release gates and monitoring.', 25, 5),

        -- founder (sum = 100)
        ('seed_topic_founder_problem', 'founder', 'problem', 'Problem identification', 'Describes a specific recurring customer pain.', 20, 0),
        ('seed_topic_founder_market', 'founder', 'market', 'Market understanding', 'Identifies a reachable segment and existing alternatives.', 15, 1),
        ('seed_topic_founder_business', 'founder', 'business', 'Business model', 'Connects pricing to acquisition and delivery costs.', 15, 2),
        ('seed_topic_founder_product', 'founder', 'product', 'Product thinking', 'Scopes a small experiment to validate demand.', 15, 3),
        ('seed_topic_founder_decisions', 'founder', 'decisions', 'Decision-making', 'Names evidence that would change a decision.', 10, 4),
        ('seed_topic_founder_execution', 'founder', 'execution', 'Execution strategy', 'Sets milestones consistent with available runway.', 15, 5),
        ('seed_topic_founder_leadership', 'founder', 'leadership', 'Communication and leadership', 'Explains how the team resolves disagreement.', 10, 6),

        -- frontend (sum = 100)
        ('seed_topic_frontend_markup', 'frontend', 'markup', 'HTML and CSS', 'Uses semantic elements and adaptive layouts.', 15, 0),
        ('seed_topic_frontend_javascript', 'frontend', 'javascript', 'JavaScript', 'Explains asynchronous ordering and stale responses.', 20, 1),
        ('seed_topic_frontend_frameworks', 'frontend', 'frameworks', 'Framework knowledge', 'Explains rendering and effect cleanup.', 15, 2),
        ('seed_topic_frontend_state', 'frontend', 'state', 'State management', 'Distinguishes local state from shared server data.', 15, 3),
        ('seed_topic_frontend_architecture', 'frontend', 'architecture', 'UI architecture', 'Defines component responsibilities and data flow.', 15, 4),
        ('seed_topic_frontend_quality', 'frontend', 'quality', 'Performance and accessibility', 'Measures rendering cost and verifies keyboard access.', 20, 5),

        -- backend (sum = 100)
        ('seed_topic_backend_fundamentals', 'backend', 'fundamentals', 'Backend fundamentals', 'Explains request handling and resource limits.', 10, 0),
        ('seed_topic_backend_api', 'backend', 'api', 'API development', 'Defines validation, errors and idempotency.', 15, 1),
        ('seed_topic_backend_database', 'backend', 'database', 'Database design', 'Uses transactions and constraints to prevent races.', 20, 2),
        ('seed_topic_backend_security', 'backend', 'security', 'Authentication and security', 'Checks identity and resource ownership separately.', 15, 3),
        ('seed_topic_backend_scaling', 'backend', 'scaling', 'Scalability', 'Estimates bottlenecks and bounds queue growth.', 15, 4),
        ('seed_topic_backend_systems', 'backend', 'systems', 'System design', 'Explains consistency and failure recovery.', 15, 5),
        ('seed_topic_backend_debugging', 'backend', 'debugging', 'Problem-solving', 'Tests a hypothesis using traces or metrics.', 10, 6)
) AS v("id", "trackSlug", "slug", "name", "criterion", "weight", "sortOrder")
    ON v."trackSlug" = t."slug"
ON CONFLICT ("trackId", "slug") DO NOTHING;

COMMIT;
