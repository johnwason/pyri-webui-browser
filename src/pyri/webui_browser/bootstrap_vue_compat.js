// Vue 3 components with the BootstrapVue 2 names and props that the PyRI WebUI templates use (b-button, b-modal,
// b-form-select, ...), drawn with Bootstrap 5 markup. bootstrap-vue-next, BootstrapVue's Vue 3 successor, has no
// browser build that works without a bundler, so the WebUI has these instead.
//
// window.PyriBootstrapVue is a Vue plugin: app.use(PyriBootstrapVue) registers the components and adds
// this.$bvModal.show(id) / hide(id) and this.$bvToast.toast(message, options).
//
// Only the BootstrapVue features the WebUI uses are here; see the BootstrapVue 2 documentation for what they do.

(function () {
    "use strict";

    let nextId = 1;
    function uniqueId(prefix) {
        return `${prefix}-${nextId++}`;
    }

    // The event passed to the modal's show, hide, ok and cancel handlers. A handler can call preventDefault() to keep
    // the modal open (or closed).
    class BvEvent {
        constructor(type, trigger) {
            this.type = type;
            this.trigger = trigger === undefined ? null : trigger;
            this.defaultPrevented = false;
        }
        preventDefault() {
            this.defaultPrevented = true;
        }
    }

    // -------- modals

    // id -> the mounted b-modal; and the ids shown before their b-modal was mounted
    const modals = new Map();
    const pendingShow = new Set();

    const bvModal = {
        show(id) {
            const m = modals.get(id);
            if (m) {
                m.show();
            } else {
                pendingShow.add(id);
            }
        },
        hide(id) {
            pendingShow.delete(id);
            const m = modals.get(id);
            if (m) {
                m.hide("event");
            }
        },
    };

    const BModal = {
        name: "BModal",
        inheritAttrs: false,
        props: {
            id: String,
            title: String,
            size: String,
            okOnly: Boolean,
            okTitle: { type: String, default: "OK" },
            okVariant: { type: String, default: "primary" },
            okDisabled: Boolean,
            cancelTitle: { type: String, default: "Cancel" },
            cancelVariant: { type: String, default: "secondary" },
            hideHeader: Boolean,
            hideHeaderClose: Boolean,
            hideFooter: Boolean,
            modalClass: [String, Array, Object],
            dialogClass: [String, Array, Object],
            bodyClass: [String, Array, Object],
            scrollable: Boolean,
            centered: Boolean,
            noCloseOnBackdrop: Boolean,
            noCloseOnEsc: Boolean,
            visible: Boolean,
            modelValue: { type: Boolean, default: undefined },
        },
        emits: ["update:modelValue", "change", "show", "shown", "hide", "hidden", "ok", "cancel"],
        data() {
            return { isVisible: false };
        },
        computed: {
            dialogClasses() {
                return [
                    this.size ? `modal-${this.size}` : "",
                    { "modal-dialog-scrollable": this.scrollable, "modal-dialog-centered": this.centered },
                    this.dialogClass,
                ];
            },
        },
        watch: {
            visible(v) {
                v ? this.show() : this.hide("event");
            },
            modelValue(v) {
                if (v === undefined) return;
                v ? this.show() : this.hide("event");
            },
        },
        mounted() {
            if (this.id) {
                modals.set(this.id, this);
                if (pendingShow.delete(this.id)) this.show();
            }
            if (this.visible || this.modelValue) this.show();
        },
        beforeUnmount() {
            if (this.id && modals.get(this.id) === this) modals.delete(this.id);
        },
        methods: {
            show() {
                if (this.isVisible) return;
                const evt = new BvEvent("show");
                this.$emit("show", evt);
                if (evt.defaultPrevented) return;
                this.isVisible = true;
                this.$emit("update:modelValue", true);
                this.$emit("change", true);
                this.$nextTick(() => {
                    const el = this.$refs.modal;
                    // Focus the first input, else the modal so Escape closes it
                    const input = el && el.querySelector("input:not([type=hidden]), select, textarea");
                    (input || el)?.focus();
                    this.$emit("shown", new BvEvent("shown"));
                });
            },
            hide(trigger) {
                if (!this.isVisible) return;
                const evt = new BvEvent("hide", trigger);
                this.$emit("hide", evt);
                if (evt.defaultPrevented) return;
                this.isVisible = false;
                this.$emit("update:modelValue", false);
                this.$emit("change", false);
                this.$nextTick(() => this.$emit("hidden", new BvEvent("hidden", trigger)));
            },
            onOk() {
                const evt = new BvEvent("ok", "ok");
                this.$emit("ok", evt);
                if (!evt.defaultPrevented) this.hide("ok");
            },
            onCancel() {
                const evt = new BvEvent("cancel", "cancel");
                this.$emit("cancel", evt);
                if (!evt.defaultPrevented) this.hide("cancel");
            },
            onBackdropClick() {
                if (!this.noCloseOnBackdrop) this.hide("backdrop");
            },
            onKeydown(evt) {
                if (evt.key === "Escape" && !this.noCloseOnEsc) {
                    evt.stopPropagation();
                    this.hide("esc");
                }
            },
        },
        // Like BootstrapVue, the content is only rendered while the modal is shown
        template: `
<teleport to="body">
  <template v-if="isVisible">
    <div ref="modal" :id="id" class="modal d-block" :class="modalClass" tabindex="-1" role="dialog" aria-modal="true"
        :aria-label="title" v-bind="$attrs" @click.self="onBackdropClick" @keydown="onKeydown">
      <div class="modal-dialog" :class="dialogClasses">
        <div class="modal-content">
          <div v-if="!hideHeader" class="modal-header">
            <slot name="modal-header">
              <h5 class="modal-title"><slot name="modal-title">{{ title }}</slot></h5>
              <button v-if="!hideHeaderClose" type="button" class="btn-close" aria-label="Close"
                  @click="hide('headerclose')"></button>
            </slot>
          </div>
          <div class="modal-body" :class="bodyClass"><slot></slot></div>
          <div v-if="!hideFooter" class="modal-footer">
            <slot name="modal-footer" :ok="onOk" :cancel="onCancel" :hide="hide">
              <button v-if="!okOnly" type="button" class="btn" :class="'btn-' + cancelVariant"
                  @click="onCancel">{{ cancelTitle }}</button>
              <button type="button" class="btn" :class="'btn-' + okVariant" :disabled="okDisabled"
                  @click="onOk">{{ okTitle }}</button>
            </slot>
          </div>
        </div>
      </div>
    </div>
    <div class="modal-backdrop show"></div>
  </template>
</teleport>`,
    };

    // -------- toasts

    const toasterClasses = {
        "b-toaster-top-right": "top-0 end-0",
        "b-toaster-top-left": "top-0 start-0",
        "b-toaster-top-center": "top-0 start-50 translate-middle-x",
        "b-toaster-top-full": "top-0 start-0 end-0",
        "b-toaster-bottom-right": "bottom-0 end-0",
        "b-toaster-bottom-left": "bottom-0 start-0",
        "b-toaster-bottom-center": "bottom-0 start-50 translate-middle-x",
        "b-toaster-bottom-full": "bottom-0 start-0 end-0",
    };

    function toaster(name) {
        name = name || "b-toaster-top-right";
        let el = document.getElementById(name);
        if (!el) {
            el = document.createElement("div");
            el.id = name;
            el.className = `toast-container position-fixed p-3 ${toasterClasses[name] || toasterClasses["b-toaster-top-right"]}`;
            el.style.zIndex = "1090";
            document.body.appendChild(el);
        }
        return el;
    }

    const bvToast = {
        // options: title, variant, autoHideDelay (ms, default 5000), noAutoHide, toaster, appendToast
        toast(message, options) {
            options = options || {};
            const toast = document.createElement("div");
            toast.className = "toast show";
            toast.setAttribute("role", options.variant === "danger" ? "alert" : "status");
            toast.setAttribute("aria-live", options.variant === "danger" ? "assertive" : "polite");
            if (options.title) {
                const header = document.createElement("div");
                header.className = "toast-header" + (options.variant ? ` text-bg-${options.variant}` : "");
                const title = document.createElement("strong");
                title.className = "me-auto";
                title.textContent = options.title;
                const close = document.createElement("button");
                close.type = "button";
                close.className = "btn-close";
                close.setAttribute("aria-label", "Close");
                close.addEventListener("click", () => toast.remove());
                header.append(title, close);
                toast.append(header);
            }
            const body = document.createElement("div");
            body.className = "toast-body";
            body.style.whiteSpace = "pre-wrap";
            body.textContent = String(message);
            toast.append(body);
            const container = toaster(options.toaster);
            if (options.appendToast === false) {
                container.prepend(toast);
            } else {
                container.append(toast);
            }
            if (!options.noAutoHide) {
                setTimeout(() => toast.remove(), options.autoHideDelay || 5000);
            }
            return toast;
        },
    };

    // -------- buttons, layout and cards

    const BButton = {
        name: "BButton",
        props: {
            variant: { type: String, default: "secondary" },
            size: String,
            type: { type: String, default: "button" },
            block: Boolean,
            pressed: { type: Boolean, default: null },
            disabled: Boolean,
        },
        template: `
<button :type="type" class="btn" :disabled="disabled"
    :class="['btn-' + variant, size ? 'btn-' + size : '', { 'w-100': block, active: pressed }]"
    :aria-pressed="pressed === null ? null : String(pressed)"><slot></slot></button>`,
    };

    const BContainer = {
        name: "BContainer",
        props: { fluid: [Boolean, String] },
        template: `<div :class="fluid ? (fluid === true || fluid === '' ? 'container-fluid' : 'container-' + fluid) : 'container'"><slot></slot></div>`,
    };

    const BRow = {
        name: "BRow",
        props: { noGutters: Boolean },
        template: `<div class="row" :class="{ 'g-0': noGutters }"><slot></slot></div>`,
    };

    const BCol = {
        name: "BCol",
        props: { cols: [String, Number], sm: [String, Number], md: [String, Number], lg: [String, Number],
                 xl: [String, Number] },
        computed: {
            classes() {
                const c = [];
                for (const bp of ["sm", "md", "lg", "xl"]) {
                    if (this[bp] !== undefined) c.push(`col-${bp}-${this[bp]}`);
                }
                c.push(this.cols !== undefined ? `col-${this.cols}` : (c.length ? "" : "col"));
                return c;
            },
        },
        template: `<div :class="classes"><slot></slot></div>`,
    };

    const BCard = {
        name: "BCard",
        props: {
            title: String,
            subTitle: String,
            header: String,
            headerClass: [String, Array, Object],
            bodyClass: [String, Array, Object],
            footer: String,
            borderVariant: String,
            bgVariant: String,
            textVariant: String,
            noBody: Boolean,
        },
        template: `
<div class="card" :class="[borderVariant ? 'border-' + borderVariant : '', bgVariant ? 'bg-' + bgVariant : '',
    textVariant ? 'text-' + textVariant : '']">
  <div v-if="header || $slots.header" class="card-header" :class="headerClass"><slot name="header">{{ header }}</slot></div>
  <slot v-if="noBody"></slot>
  <div v-else class="card-body" :class="bodyClass">
    <h4 v-if="title" class="card-title">{{ title }}</h4>
    <h6 v-if="subTitle" class="card-subtitle mb-2 text-muted">{{ subTitle }}</h6>
    <slot></slot>
  </div>
  <div v-if="footer || $slots.footer" class="card-footer"><slot name="footer">{{ footer }}</slot></div>
</div>`,
    };

    const BImg = {
        name: "BImg",
        props: { src: String, alt: String, width: [String, Number], height: [String, Number], fluid: Boolean,
                 fluidGrow: Boolean, thumbnail: Boolean, rounded: Boolean },
        template: `
<img :src="src" :alt="alt" :width="width" :height="height"
    :class="{ 'img-fluid': fluid || fluidGrow, 'w-100': fluidGrow, 'img-thumbnail': thumbnail, rounded: rounded }">`,
    };

    // -------- forms

    const BFormGroup = {
        name: "BFormGroup",
        props: { label: String, labelFor: String, description: String },
        template: `
<div class="mb-3">
  <label v-if="label || $slots.label" class="form-label" :for="labelFor"><slot name="label">{{ label }}</slot></label>
  <slot></slot>
  <div v-if="description" class="form-text">{{ description }}</div>
</div>`,
    };

    function formatInput(component, value) {
        if (component.trim) value = value.trim();
        if (component.number) {
            const n = parseFloat(value);
            if (!isNaN(n)) value = n;
        }
        return value;
    }

    // v-model updates on each input (or on change with the lazy prop); input and change are emitted with the value
    const textInputMixin = {
        props: {
            modelValue: { type: [String, Number], default: "" },
            trim: Boolean,
            number: Boolean,
            lazy: Boolean,
            size: String,
            state: { type: Boolean, default: null },
        },
        emits: ["update:modelValue", "input", "change", "update"],
        computed: {
            stateClass() {
                return this.state === true ? "is-valid" : (this.state === false ? "is-invalid" : "");
            },
        },
        methods: {
            onInput(evt) {
                const v = formatInput(this, evt.target.value);
                if (!this.lazy) {
                    this.$emit("update:modelValue", v);
                    this.$emit("update", v);
                }
                this.$emit("input", v);
            },
            onChange(evt) {
                const v = formatInput(this, evt.target.value);
                if (this.lazy) {
                    this.$emit("update:modelValue", v);
                    this.$emit("update", v);
                }
                this.$emit("change", v);
            },
        },
    };

    const BFormInput = {
        name: "BFormInput",
        mixins: [textInputMixin],
        props: { type: { type: String, default: "text" } },
        template: `
<input :type="type" class="form-control" :class="[size ? 'form-control-' + size : '', stateClass]" :value="modelValue"
    @input="onInput" @change="onChange">`,
    };

    const BFormTextarea = {
        name: "BFormTextarea",
        mixins: [textInputMixin],
        props: { rows: { type: [String, Number], default: 2 }, maxRows: [String, Number] },
        template: `
<textarea class="form-control" :class="[size ? 'form-control-' + size : '', stateClass]" :rows="rows" :value="modelValue"
    @input="onInput" @change="onChange"></textarea>`,
    };

    // options: [value, ...] or [{value, text, disabled}, ...] or {value: text, ...}; {label, options} for a group
    function normalizeOptions(options, valueField, textField, disabledField) {
        if (!options) return [];
        if (!Array.isArray(options)) {
            return Object.keys(options).map((k) => ({ value: k, text: String(options[k]), disabled: false }));
        }
        return options.map((o) => {
            if (o !== null && typeof o === "object") {
                if (Array.isArray(o.options)) {
                    return { label: o.label, options: normalizeOptions(o.options, valueField, textField, disabledField) };
                }
                const value = o[valueField];
                const text = o[textField] !== undefined ? o[textField] : value;
                return { value: value, text: String(text), disabled: !!o[disabledField] };
            }
            return { value: o, text: String(o), disabled: false };
        });
    }

    const optionsProps = {
        options: { type: [Array, Object], default: () => [] },
        valueField: { type: String, default: "value" },
        textField: { type: String, default: "text" },
        disabledField: { type: String, default: "disabled" },
    };

    const BFormSelect = {
        name: "BFormSelect",
        props: Object.assign({
            modelValue: { default: null },
            multiple: Boolean,
            selectSize: [String, Number],
            size: String,
        }, optionsProps),
        emits: ["update:modelValue", "input", "change"],
        computed: {
            normalizedOptions() {
                return normalizeOptions(this.options, this.valueField, this.textField, this.disabledField);
            },
            localValue: {
                get() {
                    return this.modelValue;
                },
                set(v) {
                    this.$emit("update:modelValue", v);
                    this.$emit("input", v);
                    this.$emit("change", v);
                },
            },
        },
        template: `
<select class="form-select" :class="size ? 'form-select-' + size : ''" v-model="localValue" :multiple="multiple"
    :size="selectSize">
  <slot name="first"></slot>
  <template v-for="(o, i) in normalizedOptions" :key="i">
    <optgroup v-if="o.options" :label="o.label">
      <option v-for="(o2, j) in o.options" :key="j" :value="o2.value" :disabled="o2.disabled">{{ o2.text }}</option>
    </optgroup>
    <option v-else :value="o.value" :disabled="o.disabled">{{ o.text }}</option>
  </template>
  <slot></slot>
</select>`,
    };

    const BFormCheckbox = {
        name: "BFormCheckbox",
        props: {
            modelValue: { default: undefined },
            checked: { default: undefined },
            value: { default: true },
            uncheckedValue: { default: false },
            switch: Boolean,
            inline: Boolean,
            name: String,
            disabled: Boolean,
        },
        emits: ["update:modelValue", "input", "change"],
        data() {
            return { inputId: uniqueId("b-form-checkbox") };
        },
        computed: {
            isChecked() {
                const v = this.modelValue !== undefined ? this.modelValue : this.checked;
                return Array.isArray(v) ? v.includes(this.value) : v === this.value;
            },
        },
        methods: {
            onChange(evt) {
                const current = this.modelValue !== undefined ? this.modelValue : this.checked;
                let v;
                if (Array.isArray(current)) {
                    v = current.filter((x) => x !== this.value);
                    if (evt.target.checked) v.push(this.value);
                } else {
                    v = evt.target.checked ? this.value : this.uncheckedValue;
                }
                this.$emit("update:modelValue", v);
                this.$emit("input", v);
                this.$emit("change", v);
            },
        },
        template: `
<div class="form-check" :class="{ 'form-switch': $props.switch, 'form-check-inline': inline }">
  <input class="form-check-input" type="checkbox" :id="inputId" :name="name" :checked="isChecked" :disabled="disabled"
      @change="onChange">
  <label class="form-check-label" :for="inputId"><slot></slot></label>
</div>`,
    };

    const BFormRadioGroup = {
        name: "BFormRadioGroup",
        props: Object.assign({
            id: String,
            modelValue: { default: null },
            name: String,
            buttons: Boolean,
            buttonVariant: { type: String, default: "outline-secondary" },
            stacked: Boolean,
            size: String,
        }, optionsProps),
        emits: ["update:modelValue", "input", "change"],
        data() {
            return { groupName: this.name || uniqueId("b-form-radio-group") };
        },
        provide() {
            return { bvRadioGroup: this };
        },
        computed: {
            normalizedOptions() {
                return normalizeOptions(this.options, this.valueField, this.textField, this.disabledField);
            },
        },
        methods: {
            select(v) {
                this.$emit("update:modelValue", v);
                this.$emit("input", v);
                this.$emit("change", v);
            },
        },
        template: `
<div :id="id" role="radiogroup" :class="buttons ? ['btn-group', size ? 'btn-group-' + size : ''] : ''">
  <b-form-radio v-for="(o, i) in normalizedOptions" :key="i" :value="o.value" :disabled="o.disabled">{{ o.text }}</b-form-radio>
  <slot></slot>
</div>`,
    };

    const BFormRadio = {
        name: "BFormRadio",
        inject: { bvRadioGroup: { default: null } },
        props: {
            value: { default: null },
            modelValue: { default: undefined },
            name: String,
            inline: Boolean,
            disabled: Boolean,
        },
        emits: ["update:modelValue", "input", "change"],
        data() {
            return { inputId: uniqueId("b-form-radio") };
        },
        computed: {
            group() {
                return this.bvRadioGroup;
            },
            isChecked() {
                const v = this.group ? this.group.modelValue : this.modelValue;
                return v === this.value;
            },
            inputName() {
                return this.group ? this.group.groupName : this.name;
            },
        },
        methods: {
            onChange() {
                if (this.group) {
                    this.group.select(this.value);
                } else {
                    this.$emit("update:modelValue", this.value);
                    this.$emit("input", this.value);
                    this.$emit("change", this.value);
                }
            },
        },
        template: `
<template v-if="group && group.buttons">
  <input type="radio" class="btn-check" autocomplete="off" :id="inputId" :name="inputName" :value="value"
      :checked="isChecked" :disabled="disabled" @change="onChange">
  <label class="btn" :class="'btn-' + group.buttonVariant" :for="inputId"><slot></slot></label>
</template>
<div v-else class="form-check" :class="{ 'form-check-inline': inline || (group && !group.stacked) }">
  <input class="form-check-input" type="radio" :id="inputId" :name="inputName" :value="value" :checked="isChecked"
      :disabled="disabled" @change="onChange">
  <label class="form-check-label" :for="inputId"><slot></slot></label>
</div>`,
    };

    // -------- carousel

    const BCarousel = {
        name: "BCarousel",
        props: {
            id: String,
            modelValue: { type: Number, default: 0 },
            interval: { type: Number, default: 5000 },
            controls: Boolean,
            indicators: Boolean,
            imgWidth: [String, Number],
            imgHeight: [String, Number],
        },
        emits: ["update:modelValue", "sliding-start", "sliding-end"],
        data() {
            return { slides: [], index: this.modelValue, timer: null };
        },
        provide() {
            return { bvCarousel: this };
        },
        watch: {
            modelValue(v) {
                this.setSlide(v);
            },
            interval() {
                this.restartTimer();
            },
        },
        mounted() {
            this.restartTimer();
        },
        beforeUnmount() {
            clearInterval(this.timer);
        },
        methods: {
            register(slideId) {
                this.slides.push(slideId);
            },
            unregister(slideId) {
                const i = this.slides.indexOf(slideId);
                if (i >= 0) this.slides.splice(i, 1);
                if (this.index >= this.slides.length) this.index = Math.max(0, this.slides.length - 1);
            },
            setSlide(i) {
                const n = this.slides.length;
                if (n === 0) return;
                i = ((i % n) + n) % n;
                if (i === this.index) return;
                this.$emit("sliding-start", i);
                this.index = i;
                this.$emit("update:modelValue", i);
                this.$emit("sliding-end", i);
            },
            prev() {
                this.setSlide(this.index - 1);
                this.restartTimer();
            },
            next() {
                this.setSlide(this.index + 1);
                this.restartTimer();
            },
            restartTimer() {
                clearInterval(this.timer);
                this.timer = this.interval > 0 ? setInterval(() => this.setSlide(this.index + 1), this.interval) : null;
            },
        },
        template: `
<div :id="id" class="carousel slide">
  <div v-if="indicators" class="carousel-indicators">
    <button v-for="(s, i) in slides" :key="s" type="button" :class="{ active: i === index }"
        :aria-current="i === index ? 'true' : null" :aria-label="'Slide ' + (i + 1)" @click="setSlide(i)"></button>
  </div>
  <div class="carousel-inner"><slot></slot></div>
  <template v-if="controls">
    <button class="carousel-control-prev" type="button" @click="prev">
      <span class="carousel-control-prev-icon" aria-hidden="true"></span><span class="visually-hidden">Previous</span>
    </button>
    <button class="carousel-control-next" type="button" @click="next">
      <span class="carousel-control-next-icon" aria-hidden="true"></span><span class="visually-hidden">Next</span>
    </button>
  </template>
</div>`,
    };

    const BCarouselSlide = {
        name: "BCarouselSlide",
        inject: { bvCarousel: { default: null } },
        props: { imgSrc: String, imgAlt: String, caption: String, text: String },
        data() {
            return { slideId: uniqueId("b-carousel-slide") };
        },
        created() {
            if (this.bvCarousel) this.bvCarousel.register(this.slideId);
        },
        beforeUnmount() {
            if (this.bvCarousel) this.bvCarousel.unregister(this.slideId);
        },
        computed: {
            isActive() {
                const c = this.bvCarousel;
                return c ? c.slides.indexOf(this.slideId) === c.index : true;
            },
        },
        template: `
<div class="carousel-item" :class="{ active: isActive }">
  <img v-if="imgSrc" class="d-block w-100" :src="imgSrc" :alt="imgAlt"
      :width="bvCarousel && bvCarousel.imgWidth" :height="bvCarousel && bvCarousel.imgHeight">
  <div v-if="caption || text || $slots.default" class="carousel-caption">
    <h3 v-if="caption">{{ caption }}</h3>
    <p v-if="text">{{ text }}</p>
    <slot></slot>
  </div>
</div>`,
    };

    const components = {
        BButton, BCard, BCarousel, BCarouselSlide, BCol, BContainer, BFormCheckbox, BFormGroup, BFormInput,
        BFormRadio, BFormRadioGroup, BFormSelect, BFormTextarea, BImg, BModal, BRow,
    };

    window.PyriBootstrapVue = {
        components: components,
        bvModal: bvModal,
        bvToast: bvToast,
        install(app) {
            for (const [name, component] of Object.entries(components)) {
                app.component(name, component);
            }
            app.config.globalProperties.$bvModal = bvModal;
            app.config.globalProperties.$bvToast = bvToast;
        },
    };
})();
