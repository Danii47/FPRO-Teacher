import com.github.javaparser.ast.ImportDeclaration;
import com.github.javaparser.ast.body.ClassOrInterfaceDeclaration;
import com.github.javaparser.ast.body.FieldDeclaration;
import com.github.javaparser.ast.body.MethodDeclaration;
import com.github.javaparser.ast.body.Parameter;
import com.github.javaparser.ast.body.VariableDeclarator;
import com.github.javaparser.ast.expr.MethodCallExpr;
import com.github.javaparser.ast.expr.NameExpr;
import com.github.javaparser.ast.stmt.BreakStmt;
import com.github.javaparser.ast.stmt.ContinueStmt;
import com.github.javaparser.ast.stmt.DoStmt;
import com.github.javaparser.ast.stmt.ForStmt;
import com.github.javaparser.ast.stmt.ReturnStmt;
import com.github.javaparser.ast.stmt.WhileStmt;
import com.github.javaparser.ast.type.ClassOrInterfaceType;
import com.github.javaparser.ast.visitor.VoidVisitorAdapter;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class AnalyzerVisitor extends VoidVisitorAdapter<List<String>> {
    private final Config config;
    private final String mainClassName;
    private final Set<String> validClassNames;
    private final Map<String, String> localVariables;

    public AnalyzerVisitor(Config config, String mainClassName) {
        this.config = config;
        this.mainClassName = mainClassName;
        this.validClassNames = new HashSet<>();
        this.localVariables = new HashMap<>();

        if (config.getAllowedClasses() != null) {
            for (String fqcn : config.getAllowedClasses()) {
                validClassNames.add(fqcn);
                String[] parts = fqcn.split("\\.");
                validClassNames.add(parts[parts.length - 1]);
            }
        }
    }

    @Override
    public void visit(ClassOrInterfaceDeclaration cid, List<String> errors) {
        for (FieldDeclaration fd : cid.getFields()) {
            for (VariableDeclarator vd : fd.getVariables()) {
                localVariables.put(vd.getNameAsString(), vd.getTypeAsString());
            }
        }
        super.visit(cid, errors);
    }

    @Override
    public void visit(MethodDeclaration md, List<String> errors) {
        for (Parameter p : md.getParameters()) {
            localVariables.put(p.getNameAsString(), p.getTypeAsString());
        }

        for (VariableDeclarator vd : md.findAll(VariableDeclarator.class)) {
            localVariables.put(vd.getNameAsString(), vd.getTypeAsString());
        }

        List<ReturnStmt> returns = md.findAll(ReturnStmt.class);
        int maxReturns = config.getStructureRules().getMaxReturns();

        if (returns.size() > maxReturns) {
            errors.add("EXCESSIVE_RETURNS:" + md.getNameAsString() + ":" + returns.size());
        }

        if (!config.getStructureRules().isAllowReturnInLoops()) {
            for (ReturnStmt r : returns) {
                boolean inLoop = r.findAncestor(ForStmt.class).isPresent() ||
                        r.findAncestor(WhileStmt.class).isPresent() ||
                        r.findAncestor(DoStmt.class).isPresent();
                if (inLoop) {
                    errors.add("RETURN_IN_LOOP:" + r.getBegin().get().line);
                }
            }
        }
        super.visit(md, errors);
    }

    @Override
    public void visit(NameExpr ne, List<String> errors) {
        String name = ne.getNameAsString();

        boolean isKnown = localVariables.containsKey(name) ||
                validClassNames.contains(name) ||
                name.equals("System") || name.equals("out") || name.equals("err") || name.equals("in") ||
                name.equals(mainClassName);

        if (!isKnown) {
            if (!ne.findAncestor(ImportDeclaration.class).isPresent()) {
                errors.add("UNDEFINED_VARIABLE:" + ne.getBegin().get().line + ":" + name);
            }
        }
        super.visit(ne, errors);
    }

    @Override
    public void visit(MethodCallExpr mc, List<String> errors) {
        String methodName = mc.getNameAsString();
        String callerType = "UNKNOWN";

        if (mc.getScope().isPresent()) {
            String scopeName = mc.getScope().get().toString();

            if (scopeName.equals("System.out") || scopeName.equals("System.err")) {
                callerType = "PrintStream";
            } else if (scopeName.equals("System")) {
                callerType = "System";
            } else if (localVariables.containsKey(scopeName)) {
                callerType = localVariables.get(scopeName);
            } else if (validClassNames.contains(scopeName)) {
                callerType = scopeName;
            } else if (mc.getScope().get().isMethodCallExpr()) {
                callerType = "CHAINED_CALL";
            }
        } else {
            boolean isLocalMethod = false;
            if (mc.findAncestor(ClassOrInterfaceDeclaration.class).isPresent()) {
                ClassOrInterfaceDeclaration classDecl = mc.findAncestor(ClassOrInterfaceDeclaration.class).get();
                isLocalMethod = !classDecl.getMethodsByName(methodName).isEmpty();
            }

            if (!isLocalMethod) {
                errors.add("UNDEFINED_METHOD:" + mc.getBegin().get().line + ":" + methodName);
            }
            super.visit(mc, errors);
            return;
        }

        boolean isAllowed = false;
        if (config.getAllowedMethods() != null && !callerType.equals("CHAINED_CALL") && !callerType.equals("UNKNOWN")) {
            for (Map.Entry<String, List<String>> entry : config.getAllowedMethods().entrySet()) {
                String className = entry.getKey();
                if (className.endsWith(callerType) && entry.getValue().contains(methodName)) {
                    isAllowed = true;
                    break;
                }
            }
        } else if (callerType.equals("CHAINED_CALL") || callerType.equals("UNKNOWN")) {
            if (config.getAllowedMethods() != null) {
                for (List<String> methods : config.getAllowedMethods().values()) {
                    if (methods.contains(methodName)) {
                        isAllowed = true;
                        break;
                    }
                }
            }
        }

        if (!isAllowed && !callerType.equals("UNKNOWN")) {
            errors.add("NOT_ALLOWED_METHOD:" + mc.getBegin().get().line + ":" + callerType + "." + methodName);
        }

        super.visit(mc, errors);
    }

    @Override
    public void visit(ClassOrInterfaceType cit, List<String> errors) {
        String type = cit.getNameAsString();
        if (Character.isUpperCase(type.charAt(0)) && !type.equals(mainClassName)) {
            if (!validClassNames.contains(type)) {
                errors.add("NOT_ALLOWED_CLASS:" + cit.getBegin().get().line + ":" + type);
            }
        }
        super.visit(cit, errors);
    }

    @Override
    public void visit(ImportDeclaration id, List<String> errors) {
        String importName = id.getNameAsString();
        if (!validClassNames.contains(importName)) {
            errors.add("NOT_ALLOWED_IMPORT:" + id.getBegin().get().line + ":" + importName);
        }
        super.visit(id, errors);
    }

    @Override
    public void visit(BreakStmt bs, List<String> errors) {
        if (!config.getStructureRules().isAllowBreak()) {
            errors.add("NOT_ALLOWED_BREAK:" + bs.getBegin().get().line);
        }
        super.visit(bs, errors);
    }

    @Override
    public void visit(ContinueStmt cs, List<String> errors) {
        if (!config.getStructureRules().isAllowContinue()) {
            errors.add("NOT_ALLOWED_CONTINUE:" + cs.getBegin().get().line);
        }
        super.visit(cs, errors);
    }

    @Override
    public void visit(ForStmt fs, List<String> errors) {
        if (!config.getStructureRules().isAllowMultipleConditionsInFor()) {
            if (fs.getCompare().isPresent()) {
                List<com.github.javaparser.ast.expr.BinaryExpr> logicExprs =
                        fs.getCompare().get().findAll(com.github.javaparser.ast.expr.BinaryExpr.class);

                for (com.github.javaparser.ast.expr.BinaryExpr be : logicExprs) {
                    if (be.getOperator() == com.github.javaparser.ast.expr.BinaryExpr.Operator.AND ||
                            be.getOperator() == com.github.javaparser.ast.expr.BinaryExpr.Operator.OR) {
                        errors.add("MULTIPLE_CONDITIONS_IN_FOR:" + fs.getBegin().get().line);
                        break;
                    }
                }
            }
        }
        super.visit(fs, errors);
    }
}