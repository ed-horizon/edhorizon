-- Add guitar_studio and piano_studio game types to learning_games

ALTER TABLE public.learning_games
    DROP CONSTRAINT IF EXISTS learning_games_game_type_check;

ALTER TABLE public.learning_games
    ADD CONSTRAINT learning_games_game_type_check CHECK (game_type IN (
        'balloon_pop',
        'monster_sort',
        'word_train',
        'memory_match',
        'frog_hopper',
        'math_balance',
        'match_following',
        'abacus_master',
        'guitar_studio',
        'piano_studio'
    ));
