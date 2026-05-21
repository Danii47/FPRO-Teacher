import com.github.javaparser.ParseProblemException;
import com.github.javaparser.Problem;
import com.github.javaparser.StaticJavaParser;
import com.github.javaparser.ast.CompilationUnit;
import com.github.javaparser.ast.body.ClassOrInterfaceDeclaration;

import java.util.ArrayList;
import java.util.List;

public class CodeAnalyzer {
    private final Config config;

    public CodeAnalyzer(Config config) {
        this.config = config;
    }

    public List<String> analyze(String sourceCode) {
        List<String> errors = new ArrayList<>();
        CompilationUnit cu;

        try {
            cu = StaticJavaParser.parse(sourceCode);
        } catch (ParseProblemException e) {
            for (Problem problem : e.getProblems()) {
                String cleanMessage = problem.getMessage().replace("\n", " ").replace("\r", "");

                int line = 0;
                if (problem.getLocation().isPresent() && problem.getLocation().get().getBegin().getRange().isPresent()) {
                    line = problem.getLocation().get().getBegin().getRange().get().begin.line;
                }

                errors.add("SYNTAX_ERROR:" + line + ":" + cleanMessage);
            }
            return errors;
        } catch (Exception e) {
            errors.add("CRITICAL_ERROR:0:Error inesperado al leer el código: " + e.getMessage());
            return errors;
        }

        String mainClassName = "";
        List<ClassOrInterfaceDeclaration> classes = cu.findAll(ClassOrInterfaceDeclaration.class);
        if (!classes.isEmpty()) {
            mainClassName = classes.get(0).getNameAsString();
        }

        cu.accept(new AnalyzerVisitor(config, mainClassName), errors);

        return errors;
    }
}