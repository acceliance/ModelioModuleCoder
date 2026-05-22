/**
 * Library of idiomatic Modelio Java code snippets.
 * Returned by the get_snippet tool so the agent can reference real patterns.
 */

export interface Snippet {
  category: string;
  action: string;
  description: string;
  code: string;
}

export const SNIPPETS: Snippet[] = [
  // ─── Transactions ─────────────────────────────────────────────────────────
  {
    category: "transaction",
    action: "create",
    description: "Wrap model mutations in a safe transaction",
    code: `
IModelingSession session = moduleContext.getModelingSession();
try (ITransaction t = session.createTransaction("MyOperation")) {
    // ... your mutations ...
    t.commit();
} catch (Exception e) {
    moduleContext.getLogService().error(e);
}`.trim(),
  },

  // ─── Stereotypes ──────────────────────────────────────────────────────────
  {
    category: "stereotype",
    action: "apply",
    description: "Apply a stereotype to a model element",
    code: `
IMetamodelExtensions extensions = moduleContext.getModelingSession().getMetamodelExtensions();
Stereotype stereo = extensions.getStereotype("MyModule", "MyStereotype", element.getMClass());
if (stereo != null && !element.isStereotyped("MyModule", "MyStereotype")) {
    element.getExtension().add(stereo);
}`.trim(),
  },
  {
    category: "stereotype",
    action: "check",
    description: "Check whether an element has a given stereotype",
    code: `
boolean hasIt = element.isStereotyped("MyModule", "MyStereotype");`.trim(),
  },
  {
    category: "stereotype",
    action: "remove",
    description: "Remove a stereotype from a model element",
    code: `
Stereotype stereo = extensions.getStereotype("MyModule", "MyStereotype", element.getMClass());
if (stereo != null) {
    element.getExtension().remove(stereo);
}`.trim(),
  },

  // ─── Tagged values ────────────────────────────────────────────────────────
  {
    category: "taggedvalue",
    action: "read",
    description: "Read a tagged value (first value) from an element",
    code: `
List<TaggedValue> tags = element.getTag("MyModule", "myTagName");
String value = tags.isEmpty() ? "" : tags.get(0).getActual().get(0).getValue();`.trim(),
  },
  {
    category: "taggedvalue",
    action: "write",
    description: "Set a tagged value on an element",
    code: `
IMetamodelExtensions ext = session.getMetamodelExtensions();
TagType tagType = ext.getTagType("MyModule", "myTagName", element.getMClass());
if (tagType != null) {
    IUmlModel model = session.getModel();
    // Remove existing values first
    element.getTag("MyModule", "myTagName").clear();
    // Create new tagged value
    TaggedValue tv = model.createTaggedValue(tagType, element);
    TagParameter tp = model.createTagParameter();
    tp.setValue("myValue");
    tv.getActual().add(tp);
}`.trim(),
  },

  // ─── Element creation ─────────────────────────────────────────────────────
  {
    category: "element",
    action: "create_class",
    description: "Create a UML Class inside a Package",
    code: `
IUmlModel model = session.getModel();
Package pkg = (Package) session.findById(Package.class, packageUuid);
Class newClass = model.createClass("MyNewClass", pkg);
newClass.setVisibility(VisibilityMode.PUBLIC);`.trim(),
  },
  {
    category: "element",
    action: "create_attribute",
    description: "Add an Attribute to a Class",
    code: `
DataType stringType = (DataType) session.findById(DataType.class, STRING_TYPE_UUID);
Attribute attr = model.createAttribute("myAttr", stringType, ownerClass);
attr.setVisibility(VisibilityMode.PRIVATE);`.trim(),
  },
  {
    category: "element",
    action: "create_operation",
    description: "Add an Operation to a Class",
    code: `
Operation op = model.createOperation("myMethod", ownerClass);
op.setVisibility(VisibilityMode.PUBLIC);
// Add a return parameter
Parameter ret = model.createParameter();
ret.setName("return");
ret.setParameterPassing(PassingMode.RETURN);
op.getIO().add(ret);`.trim(),
  },
  {
    category: "element",
    action: "create_dependency",
    description: "Create a Dependency between two elements",
    code: `
Dependency dep = model.createDependency(sourceElement, targetElement, "myDep");
dep.setName("uses");`.trim(),
  },

  // ─── Navigation / iteration ───────────────────────────────────────────────
  {
    category: "navigation",
    action: "iterate_package",
    description: "Iterate all Classes inside a Package (including sub-packages)",
    code: `
private void visitPackage(Package pkg, Consumer<Class> visitor) {
    for (ModelTree child : pkg.getOwnedElement()) {
        if (child instanceof Class cls) {
            visitor.accept(cls);
        } else if (child instanceof Package subPkg) {
            visitPackage(subPkg, visitor);
        }
    }
}`.trim(),
  },
  {
    category: "navigation",
    action: "find_by_stereotype",
    description: "Find all elements with a given stereotype in the whole project",
    code: `
IModelingSession session = ctx.getModelingSession();
List<MObject> found = new ArrayList<>();
for (MObject obj : session.findByClass(Class.class, true)) {
    if (obj.isStereotyped("MyModule", "MyStereotype")) {
        found.add(obj);
    }
}`.trim(),
  },

  // ─── Notes ────────────────────────────────────────────────────────────────
  {
    category: "note",
    action: "read",
    description: "Read a note from an element",
    code: `
String content = element.getNoteContent("MyModule", "myNoteType");
// returns null if the note doesn't exist`.trim(),
  },
  {
    category: "note",
    action: "write",
    description: "Write (or replace) a note on an element",
    code: `
element.putNoteContent("MyModule", "myNoteType", "my content");`.trim(),
  },

  // ─── Commands ─────────────────────────────────────────────────────────────
  {
    category: "command",
    action: "handler_skeleton",
    description: "Full skeleton for a module command handler",
    code: `
package com.example.mymodule.command;

import java.util.List;
import org.modelio.api.modelio.model.IModelingSession;
import org.modelio.api.modelio.model.ITransaction;
import org.modelio.api.module.command.DefaultModuleCommandHandler;
import org.modelio.api.module.context.IModuleContext;
import org.modelio.metamodel.uml.infrastructure.ModelElement;
import org.modelio.vcore.smkernel.mapi.MObject;

public class MyCommandHandler extends DefaultModuleCommandHandler {

    @Override
    public void actionPerformed(List<MObject> selectedElements, IModule module) {
        IModuleContext ctx = module.getModuleContext();
        IModelingSession session = ctx.getModelingSession();
        try (ITransaction t = session.createTransaction("MyCommand")) {
            for (MObject obj : selectedElements) {
                if (obj instanceof ModelElement element) {
                    process(element, ctx);
                }
            }
            t.commit();
        } catch (Exception e) {
            ctx.getLogService().error(e);
        }
    }

    private void process(ModelElement element, IModuleContext ctx) {
        // TODO implement
    }

    @Override
    public boolean accept(List<MObject> selectedElements, IModule module) {
        return !selectedElements.isEmpty();
    }
}`.trim(),
  },

  // ─── Lifecycle ────────────────────────────────────────────────────────────
  {
    category: "lifecycle",
    action: "handler_skeleton",
    description: "Module lifecycle handler skeleton",
    code: `
package com.example.mymodule.lifecycle;

import org.modelio.api.module.AbstractJavaModule;
import org.modelio.api.module.lifecycle.DefaultModuleLifeCycleHandler;
import org.modelio.api.module.lifecycle.ModuleException;

public class MyModuleLifeCycleHandler extends DefaultModuleLifeCycleHandler {

    public MyModuleLifeCycleHandler(AbstractJavaModule module) {
        super(module);
    }

    @Override
    public boolean start() throws ModuleException {
        boolean started = super.start();
        if (started) {
            // Register listeners, init resources
        }
        return started;
    }

    @Override
    public void stop() {
        // Clean up resources, unregister listeners
        super.stop();
    }
}`.trim(),
  },

  // ─── Audit ────────────────────────────────────────────────────────────────
  {
    category: "audit",
    action: "rule_skeleton",
    description: "Audit rule skeleton",
    code: `
package com.example.mymodule.audit;

import java.util.ArrayList;
import java.util.List;
import org.modelio.api.module.context.IModuleContext;
import org.modelio.audit.engine.core.AbstractControl;
import org.modelio.audit.engine.core.AbstractRule;
import org.modelio.audit.engine.core.AuditEntry;
import org.modelio.audit.engine.core.IAuditExecutionPlan;
import org.modelio.audit.service.AuditSeverity;
import org.modelio.metamodel.uml.statik.Class;
import org.modelio.vcore.smkernel.mapi.MObject;

public class R001HasAttributes extends AbstractRule<Class> {

    public static final String RULEID = "R001";

    @Override
    public String getRuleId() { return RULEID; }

    @Override
    public List<AuditEntry> check(IAuditExecutionPlan plan,
                                  IModuleContext context,
                                  MObject element) {
        List<AuditEntry> results = new ArrayList<>();
        Class cls = (Class) element;
        if (cls.getOwnedAttribute().isEmpty()) {
            results.add(new AuditEntry(RULEID, AuditSeverity.AuditWarning, cls,
                "Class '" + cls.getName() + "' has no attributes"));
        }
        return results;
    }
}`.trim(),
  },
];

// ─── Lookup helpers ──────────────────────────────────────────────────────────

export function getSnippet(category: string, action: string): string {
  const snippet = SNIPPETS.find(
    (s) =>
      s.category.toLowerCase() === category.toLowerCase() &&
      s.action.toLowerCase() === action.toLowerCase()
  );
  if (snippet) {
    return `// ${snippet.description}\n\n${snippet.code}`;
  }
  return listSnippets();
}

export function listSnippets(): string {
  const grouped: Record<string, string[]> = {};
  for (const s of SNIPPETS) {
    if (!grouped[s.category]) grouped[s.category] = [];
    grouped[s.category].push(`  ${s.action.padEnd(24)} – ${s.description}`);
  }
  return Object.entries(grouped)
    .map(([cat, items]) => `[${cat}]\n${items.join("\n")}`)
    .join("\n\n");
}
