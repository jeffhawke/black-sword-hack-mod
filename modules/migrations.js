import {CLASSIC_ORIGIN_MAP} from './constants.js';

const MIGRATIONS_VERSION  = 2;
const BACKGROUND_SLOTS    = ["first", "second", "third"];
const CLASSIC_ORIGIN_KEYS = ["barbarian", "civilized", "decadent"];

/**
 * Returns true when a background stored on an actor is still the plain name
 * used before backgrounds were keyed by their origin.
 */
function isLegacyClassicBackgroundKey(key) {
    return(key !== "" && !CLASSIC_ORIGIN_KEYS.some((origin) => key.startsWith(`${origin}#`)));
}

/**
 * Update character birth options if they are just a reference to a localized
 * text entry.
 */
async function updateCharacterBirthPlaces() {
    for(const actor of game.actors) {
        if(actor.type !== "character") {
            continue;
        }

        if(actor.system.birth.startsWith("bsh.births")) {
            console.log(`Migrating the birthplace of '${actor.name}' (id: ${actor.id}).`);

            await actor.update({system: {birth: game.i18n.localize(actor.system.birth)}}, {diff: true});
        }
    }
}

/**
 * This migration upgrades character backgrounds from being a simple string to
 * one based on an origin id and background index.
 */
async function updateClassicCharacterBackgrounds() {
    if(game.settings.get("black-sword-hack-mod", "customOrigins")) {
        return;
    }

    for(const actor of game.actors) {
        if(actor.type !== "character") {
            continue;
        }

        let legacyKeys = BACKGROUND_SLOTS.map((slot) => `${actor.system.backgrounds[slot]}`.trim());

        if(!legacyKeys.some(isLegacyClassicBackgroundKey)) {
            continue;
        }

        let updates = {system: {backgrounds: {}}};
        let isValid = true;

        BACKGROUND_SLOTS.forEach((slot, index) => {
            let key = legacyKeys[index];

            if(!isLegacyClassicBackgroundKey(key)) {
                return;
            }

            let background = CLASSIC_ORIGIN_MAP[key];

            if(background) {
                console.log(`Migrating the '${key}' background of '${actor.name}' (id: ${actor.id}) to '${background.id}#${background.key}'.`);
                updates.system.backgrounds[slot] = `${background.id}#${background.key}`;
            } else {
                console.error(`Unable to migrate the '${key}' background for character id '${actor.id}' (${actor.name}).`);
                isValid = false;
            }
        });

        if(isValid && Object.keys(updates.system.backgrounds).length > 0) {
            await actor.update(updates, {diff: true});
        }
    }
}

/**
 * Update the background for every custom origin to given them unique keys.
 */
async function updateOriginBackgrounds() {
    for(const item of game.items) {
        if(item.type !== "origin") {
            continue;
        }

        let backgrounds = item.system.backgrounds.map((entry) => JSON.parse(entry));
        let hasChanged  = false;

        backgrounds.forEach((background) => {
            if(typeof background.key === "string" && !background.key.includes("#")) {
                console.log(`Updating background key for '${background.name}' from '${background.key}' to '${item.id}#${background.key}'.`);
                background.key = `${item.id}#${background.key}`;
                hasChanged = true;
            }
        });

        if(hasChanged) {
            await item.update({system: {backgrounds: backgrounds.map((entry) => JSON.stringify(entry))}}, {diff: true});
        }
    }
}

/**
 * Update characters created under the custom origins option so that they have
 * the correct background keys.
 */
async function updateNewCharacterBackgrounds() {
    if(!game.settings.get("black-sword-hack-mod", "customOrigins")) {
        return;
    }

    for(const actor of game.actors) {
        if(actor.type !== "character") {
            continue;
        }

        let updates   = {system: {backgrounds: {}}};
        let hasChanged = false;

        for(const slot of BACKGROUND_SLOTS) {
            let reference = actor.system.backgrounds[slot];
            let key       = `${reference && reference.key ? reference.key : reference}`.trim();

            if(key === "" || key.includes("#")) {
                continue;
            }

            let newKey = getNewBackgroundKey(key);

            if(newKey) {
                console.log(`Updating the '${key}' background key of '${actor.name}' (id: ${actor.id}) to '${newKey}'.`);
                updates.system.backgrounds[slot] = newKey;
                hasChanged = true;
            } else {
                console.error(`Unable to migrate the '${key}' background for actor id '${actor.id}' (${actor.name}).`);
            }
        }

        if(hasChanged) {
            await actor.update(updates, {diff: true});
        }
    }
}

function getNewBackgroundKey(oldKey) {
    let newKey;
    let origins = game.items.filter((item) => item.type === "origin");

    for(let i = 0; i < origins.length && !newKey; i++) {
        let backgrounds = origins[i].system.backgrounds.map((entry) => JSON.parse(entry));
        let background  = backgrounds.find((entry) => {
            let match = `${entry.key}`.match(/^[^#]+#(.*)/);

            return(match && match[1] === oldKey);
        });

        if(background) {
            newKey = background.key;
        }
    }
    return(newKey);
}

/**
 * Write the cleaned system data of every character back to the database.
 * Fields of the old character data model are pruned at load time, but they
 * remain in the stored data until the document is saved again.
 */
async function saveNormalizedCharacterData() {
    for(const actor of game.actors) {
        if(actor.type !== "character") {
            continue;
        }

        console.log(`Saving the normalized data of '${actor.name}' (id: ${actor.id}).`);
        await actor.update({system: actor.system.toObject()}, {diff: true, recursive: false});
    }
}

async function runMigrations() {
    console.log("Running migrations...");

    await updateOriginBackgrounds();
    await updateClassicCharacterBackgrounds();
    await updateNewCharacterBackgrounds();
    await updateCharacterBirthPlaces();
    await saveNormalizedCharacterData();

    console.log(`Migrations complete, data version ${MIGRATIONS_VERSION}.`);
}

/**
 * Runs the migrations once per world and data version. Migrations write to
 * world data, so only the GM may run them.
 */
async function migrateIfNeeded() {
    let currentVersion = game.settings.get("black-sword-hack-mod", "migrationsVersion");

    if(!game.user.isGM || currentVersion >= MIGRATIONS_VERSION) {
        return;
    }

    await runMigrations();
    await game.settings.set("black-sword-hack-mod", "migrationsVersion", MIGRATIONS_VERSION);
}

export {MIGRATIONS_VERSION, migrateIfNeeded, runMigrations};
