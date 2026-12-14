export default class ConsumableSheet extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.sheets.ItemSheetV2) {
    /** @override */
    get title() {
        return(this.document.name || this.document.id);
    }

    static DEFAULT_OPTIONS = {
        classes:  ["app", "window-app", "sheet", "bsh", "bsh-sheet", "bsh-consumable"],
        form:     {closeOnSubmit: false,
                   submitOnChange: true},
        position: {width: 600, height: 500},
        tag:      "form",
        window:   {resizable: true}
    };

    static PARTS = {
        main: {template: "systems/black-sword-hack-mod/templates/sheets/consumable-sheet.html"}
    };

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);

        context.item            = this.item;
        context.data            = this.item;
        context.cssClass        = "sheet bsh bsh-sheet bsh-consumable";
        context.configuration   = CONFIG.configuration;
        context.openingUserIsGM = game.user.isGM;

        return(context);
    }
}
