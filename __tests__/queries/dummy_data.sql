-- USERS
INSERT INTO users (id, email) VALUES
    (1, 'alice@example.com'),
    (2, 'bob@example.com'),
    (3, 'carol@example.com');

-- GROUPS
INSERT INTO groups (id, name) VALUES
    (1, 'admins'),
    (2, 'editors'),
    (3, 'viewers');

-- USER <-> GROUP MEMBERSHIPS
INSERT INTO users_groups (user_id, group_id) VALUES
    (1, 1), -- alice -> admins
    (2, 2), -- bob   -> editors
    (3, 3), -- carol -> viewers
    (2, 3); -- bob   -> viewers also

-- RESOURCES
INSERT INTO resources (id, user_id, name) VALUES
    (1, 1, 'Server Config'),
    (2, 2, 'Marketing Plan'),
    (3, 3, 'Public Handbook');

-- RAW ACCESS RULES
INSERT INTO resources_access (id, resource_id, entity, user_id, group_id) VALUES
    -- Resource 1: direct access to Bob
    (1, 1, 'user', 2, NULL),

    -- Resource 1: group access to admins
    (2, 1, 'group', NULL, 1),

    -- Resource 2: group access to editors
    (3, 2, 'group', NULL, 2),

    -- Resource 2: direct access to Carol
    (4, 2, 'user', 3, NULL),

    -- Resource 3: everyone can access
    (5, 3, 'everyone', NULL, NULL);

-- PRECOMPUTED EFFECTIVE ACCESS
-- Resource 1:
--   alice via admins
--   bob directly
INSERT INTO resources_effective_access (id, resource_id, user_id) VALUES
    (1, 1, 1),
    (2, 1, 2),

-- Resource 2:
--   bob via editors
--   carol directly
    (3, 2, 2),
    (4, 2, 3),

-- Resource 3:
--   everyone = alice, bob, carol
    (5, 3, 1),
    (6, 3, 2),
    (7, 3, 3);