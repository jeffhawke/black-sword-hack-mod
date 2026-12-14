import {logAttributeTest, logAttackRoll} from './chat_messages.js';
import {calculateCharacterData} from './shared.js';

export default class AttributeTestDialog extends foundry.applications.api.DialogV2 {
    constructor(actor, attribute, settings={}, options={}) {
        let buttons = [{action:   "rollIt",
                        callback: () => this._onRollIt(),
                        default:  true,
                        label:    game.i18n.localize("bsh.buttons.rollIt")}];

        super(Object.assign({}, settings, {classes: ["app", "window-app", "bsh-attribute-test-dialog"],
                                           buttons: buttons,
                                           window:  {title: settings.title}}));
        this._actor     = actor;
        this._attribute = attribute;
        this._options   = options;
        this._settings  = settings;
    }

    /** @override */
    _onRender(context, options) {
        super._onRender(context, options);

        this.element.querySelectorAll('input[name="threat"], input[name="opponent"]').forEach((element) => {
            element.addEventListener("change", this._onNumberChanged.bind(this));
        });
    }

    get actor() {
        return(this._actor);
    }

    get adjustment() {
        let value = this.element.querySelector('select[name="adjustment"]').value;

        if(value !== "") {
            return(parseInt(value));
        } else {
            return(0);
        }
    }

    get attribute() {
        return(this._attribute);
    }

    get isWithAdvantage() {
        return(this.rollType === "advantage");
    }

    get isWithDisadvantage() {
        return(this.rollType === "disadvantage");
    }

    get rollType() {
        return(this.element.querySelector('select[name="type"]').value);
    }

    get threat() {
        let opponentString = this.element.querySelector('input[name="opponent"]').value.trim();
        let opponentValue = parseInt(opponentString);
        if(opponentValue<0) {
            opponentValue = 0;
        }
        let threatValue = opponentValue - this._actor.system.level;

        if(threatValue<0) {
            threatValue = 0;
        }            
        return threatValue;
    }

    get totalAdjustment() {
        return(this.threat + this.adjustment);
    }

    _onBonusPenaltyChanged(event) {
        if(event.currentTarget.value.trim() === "") {
            event.currentTarget.value = 0;
        }

    }

    _onRollIt() {
        if (this._settings.isWeaponRoll) {
            logAttackRoll( this._actor.id, 
                           this._settings.weaponId, 
                           this.isWithAdvantage, 
                           this.isWithDisadvantage,
                           false,
                           this.totalAdjustment);
        }
        else {
            logAttributeTest(this._actor,
                             this._attribute,
                             this.isWithAdvantage,
                             this.isWithDisadvantage,
                             false,
                             this.totalAdjustment);
        }
    }

    _onNumberChanged(event) {
        let valueString = event.currentTarget.value.trim();
        let value = (valueString !== "") ? parseInt(valueString) : 0;
        if(value < 0) {
            value = 0;
        }
        event.currentTarget.value = value;

        let threatLevel = value - this._actor.system.level;
        if(threatLevel<0) {
            threatLevel = 0;
        }
        this.element.querySelector('span[name="threat"]').innerText = threatLevel;

    }

    static async build(actor, attribute, options={}) {
        let settings = Object.assign({}, options);
        let data     = {adjustment:    (settings.adjustment || 0),
                        attribute:     game.i18n.localize(`bsh.attributes.${attribute}.long`),
                        level:         actor.system.level,
                        isWeaponRoll:  (settings.isWeaponRoll || false),
                        weaponId:      (settings.weaponId || -1),
                        configuration: CONFIG.configuration,
                        score:         0,
                        threat:        (settings.threat || 0),
                        type:          (settings.rollType || "standard")};

        calculateCharacterData(actor, CONFIG.configuration);
        let calculated = actor.system.calculated || actor.system.attributes;
        data.score     = calculated[attribute];
        if (settings.isWeaponRoll) {
            settings.title = actor.name + " : " + game.i18n.localize(`bsh.rolls.attacks.${attribute}.title`)
        } else {
            settings.title = actor.name + " : " + game.i18n.localize(`bsh.rolls.tests.${attribute}.title`);
        }

        settings.content = await foundry.applications.handlebars.renderTemplate("systems/black-sword-hack-mod/templates/roll-modal.html", data);

        return(new AttributeTestDialog(actor, attribute, settings, options));
    }
}
