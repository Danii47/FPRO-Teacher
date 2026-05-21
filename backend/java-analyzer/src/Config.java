import java.util.List;
import java.util.Map;

public class Config {
    private StructureRules structureRules;
    private List<String> allowedClasses;
    private Map<String, List<String>> allowedMethods;

    public StructureRules getStructureRules() {
        return structureRules;
    }

    public List<String> getAllowedClasses() {
        return allowedClasses;
    }

    public Map<String, List<String>> getAllowedMethods() {
        return allowedMethods;
    }
}